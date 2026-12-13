package com.wortweg.lesson;

import com.wortweg.common.ApiException;
import com.wortweg.common.UserTime;
import com.wortweg.config.EngineConfig;
import com.wortweg.content.ContentService;
import com.wortweg.content.ContentSnapshot;
import com.wortweg.content.Exercise;
import com.wortweg.content.Lesson;
import com.wortweg.content.LessonKind;
import com.wortweg.content.Level;
import com.wortweg.exercise.ExerciseAttemptRepository;
import com.wortweg.stats.StatsWriter;
import com.wortweg.stats.StreakService;
import com.wortweg.stats.UserStats;
import com.wortweg.user.UserService;
import com.wortweg.vocab.VocabService;
import com.wortweg.vocab.WordProgress;
import com.wortweg.vocab.WordProgressRepository;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class LessonService {

    private final LessonProgressRepository lessons;
    private final WordProgressRepository wordProgress;
    private final ExerciseAttemptRepository attempts;
    private final ContentService content;
    private final VocabService vocab;
    private final StatsWriter stats;
    private final UserService users;
    private final Clock clock;

    public LessonService(LessonProgressRepository lessons, WordProgressRepository wordProgress,
                         ExerciseAttemptRepository attempts, ContentService content, VocabService vocab,
                         StatsWriter stats, UserService users, Clock clock) {
        this.lessons = lessons;
        this.wordProgress = wordProgress;
        this.attempts = attempts;
        this.content = content;
        this.vocab = vocab;
        this.stats = stats;
        this.users = users;
        this.clock = clock;
    }

    // ---- track ---------------------------------------------------------------------------------------------

    private record TrackState(Map<Integer, LessonProgress> progress, List<UnlockPolicy.Station> stations,
                              LocalDate today) {
    }

    private TrackState state(String userId) {
        LocalDate today = UserTime.today(clock, users.timezone(userId));
        Map<Integer, LessonProgress> byDay = new HashMap<>();
        Map<Integer, UnlockPolicy.ProgressInfo> info = new HashMap<>();
        for (LessonProgress p : lessons.findAll(userId)) {
            byDay.put(p.getDay(), p);
            info.put(p.getDay(), new UnlockPolicy.ProgressInfo(p.getStatus(),
                    p.getCompletedLocalDate() == null ? null : LocalDate.parse(p.getCompletedLocalDate())));
        }
        int total = content.snapshot().lessonsByDay().size();
        return new TrackState(byDay, UnlockPolicy.compute(total, info, today), today);
    }

    private LessonDtos.TrackStation station(UnlockPolicy.Station s, LessonProgress p) {
        Lesson l = content.lesson(s.day());
        boolean completed = s.status() == StationStatus.COMPLETED;
        return new LessonDtos.TrackStation(s.day(), l.level(), l.kind().name(), l.title(), s.status(),
                p == null ? null : p.getScore(),
                p == null ? null : p.getCompletedAt(),
                completed ? null : s.unlocksOn());
    }

    public List<LessonDtos.TrackStation> track(String userId) {
        TrackState st = state(userId);
        return st.stations().stream().map(s -> station(s, st.progress().get(s.day()))).toList();
    }

    public LessonDtos.Today today(String userId) {
        TrackState st = state(userId);
        UnlockPolicy.Station pick = st.stations().stream()
                .filter(s -> s.status() == StationStatus.IN_PROGRESS || s.status() == StationStatus.AVAILABLE)
                .findFirst()
                .or(() -> st.stations().stream()
                        .filter(s -> s.status() == StationStatus.UNLOCKS_TOMORROW || s.status() == StationStatus.LOCKED)
                        .findFirst())
                .orElse(st.stations().get(st.stations().size() - 1));
        return new LessonDtos.Today(station(pick, st.progress().get(pick.day())), content.lessonDetail(pick.day()));
    }

    // ---- runs ----------------------------------------------------------------------------------------------

    public LessonDtos.LessonRun start(String userId, int day) {
        Lesson lesson = content.lesson(day);
        TrackState st = state(userId);
        UnlockPolicy.Station station = st.stations().get(day - 1);
        if (station.status() == StationStatus.LOCKED || station.status() == StationStatus.UNLOCKS_TOMORROW) {
            throw ApiException.lessonLocked(station.status() == StationStatus.UNLOCKS_TOMORROW
                    ? "Day " + day + " unlocks on " + station.unlocksOn()
                    : "Day " + day + " is locked. Complete day " + (day - 1) + " first.");
        }
        LessonProgress existing = st.progress().get(day);
        if (existing != null) {
            boolean failedFinal = lesson.kind() == LessonKind.FINAL
                    && existing.getStatus() == LessonProgress.Status.COMPLETED
                    && !Boolean.TRUE.equals(existing.getPassed());
            if (!failedFinal) {
                return toRun(existing, station.status());
            }
            // FINAL not passed: restarting resets the run (06 §8).
            initRun(userId, existing, lesson);
            lessons.save(userId, existing);
            return toRun(existing, StationStatus.IN_PROGRESS);
        }

        LessonProgress p = new LessonProgress();
        p.setUserId(userId);
        p.setDay(day);
        initRun(userId, p, lesson);
        try {
            p = lessons.save(userId, p);
        } catch (DuplicateKeyException race) {
            LessonProgress other = lessons.find(userId, day).orElseThrow(() -> race);
            return toRun(other, StationStatus.IN_PROGRESS);
        }
        vocab.introduceInternal(userId, lesson.newWordIdsOrEmpty());
        stats.markTrackStarted(userId);
        return toRun(p, StationStatus.IN_PROGRESS);
    }

    /** Fresh run state: steps, warm-up words, exercises (resolved and frozen for REVIEW lessons). */
    private void initRun(String userId, LessonProgress p, Lesson lesson) {
        Instant now = clock.instant();
        p.setStatus(LessonProgress.Status.IN_PROGRESS);
        p.setStartedAt(now);
        p.setSteps(LessonProgress.emptySteps());
        p.setExerciseScores(new LinkedHashMap<>());
        p.setQuizAnswers(0);
        p.setQuizValue(0);
        List<WordProgress> introduced = wordProgress.findAll(userId);

        if (lesson.kind() == LessonKind.REVIEW && lesson.review() != null) {
            ContentSnapshot snap = content.snapshot();
            List<String> words = ReviewResolver.weakestWords(introduced, lesson.review().weakWords());
            List<ReviewResolver.AttemptInfo> history = attempts.findAllSummaries(userId).stream()
                    .map(a -> new ReviewResolver.AttemptInfo(a.getExerciseId(), a.getScore(), a.getSubmittedAt()))
                    .toList();
            List<String> hard = snap.exercises().stream()
                    .filter(e -> e.level() == Level.HARD).map(Exercise::id).toList();
            Lesson finalLesson = snap.lessonsByDay().get(EngineConfig.TRACK_DAYS);
            List<String> exercises = ReviewResolver.lowestExercises(history, hard,
                    lesson.review().retakeLowestExercises(),
                    finalLesson == null ? List.of() : finalLesson.exerciseIdsOrEmpty());
            p.setResolvedReview(new LessonProgress.ResolvedReview(words, exercises));
            p.setWarmupWordIds(words);
            p.setExerciseIds(exercises);
        } else {
            p.setResolvedReview(null);
            p.setWarmupWordIds(ReviewResolver.warmupWords(introduced, lesson.newWordIdsOrEmpty(), now,
                    EngineConfig.WARMUP_MAX_WORDS));
            p.setExerciseIds(lesson.exerciseIdsOrEmpty());
        }
        Map<String, Boolean> steps = p.getSteps();
        if (lesson.newWordIdsOrEmpty().isEmpty()) {
            steps.put("newWords", true); // REVIEW/FINAL have no new-words step
        }
        if (p.getWarmupWordIds().isEmpty()) {
            steps.put("warmup", true); // nothing to warm up
        }
        if (lesson.grammarNote() == null) {
            steps.put("grammar", true);
        }
        if (p.getExerciseIds().isEmpty()) {
            steps.put("exercises", true);
        }
    }

    public LessonDtos.LessonRun run(String userId, int day) {
        Lesson lesson = content.lesson(day);
        TrackState st = state(userId);
        UnlockPolicy.Station station = st.stations().get(day - 1);
        LessonProgress p = st.progress().get(day);
        if (p != null) {
            return toRun(p, station.status());
        }
        return new LessonDtos.LessonRun(day, station.status(), LessonProgress.emptySteps(), List.of(),
                lesson.exerciseIdsOrEmpty(), List.of(), Map.of());
    }

    public LessonDtos.LessonRun completeStep(String userId, int day, String step) {
        if (!LessonProgress.STEPS.contains(step)) {
            throw ApiException.validation("step", "must be one of " + String.join(", ", LessonProgress.STEPS));
        }
        content.lesson(day);
        LessonProgress p = requireStarted(userId, day);
        if ("exercises".equals(step)) {
            List<String> missing = new ArrayList<>();
            for (String exId : p.getExerciseIds()) {
                if (!p.getExerciseScores().containsKey(exId)) {
                    // Fallback: an attempt made during this run without lessonDay still counts.
                    attempts.bestScoreSince(userId, exId, p.getStartedAt())
                            .ifPresentOrElse(s -> p.getExerciseScores().put(exId, s), () -> missing.add(exId));
                }
            }
            if (!missing.isEmpty()) {
                throw ApiException.conflictValidation("Submit an attempt for each lesson exercise first: "
                        + String.join(", ", missing));
            }
        }
        p.getSteps().put(step, true);
        lessons.save(userId, p);
        return toRun(p, p.getStatus() == LessonProgress.Status.COMPLETED ? StationStatus.COMPLETED : StationStatus.IN_PROGRESS);
    }

    public LessonDtos.LessonCompletion complete(String userId, int day) {
        Lesson lesson = content.lesson(day);
        LessonProgress p = requireStarted(userId, day);
        if (!p.allStepsDone()) {
            List<String> open = LessonProgress.STEPS.stream()
                    .filter(s -> !Boolean.TRUE.equals(p.getSteps().get(s))).toList();
            throw ApiException.conflictValidation("Finish all steps first: " + String.join(", ", open));
        }
        int score = lessonScore(p);
        boolean first = p.getCompletedLocalDate() == null;
        String tz = users.timezone(userId);
        Instant now = clock.instant();
        int xp = 0;
        if (first) {
            xp = EngineConfig.XP_LESSON_BASE + (int) Math.round(score / (double) EngineConfig.LESSON_SCORE_XP_DIVISOR);
            p.setCompletedAt(now);
            p.setCompletedLocalDate(UserTime.localDate(now, tz).toString());
            p.setXpEarned(xp);
        }
        p.setStatus(LessonProgress.Status.COMPLETED);
        p.setScore(p.getScore() == null ? score : Math.max(p.getScore(), score));
        boolean passed = p.getScore() >= EngineConfig.FINAL_PASS_SCORE;
        p.setPassed(lesson.kind() == LessonKind.FINAL ? passed : Boolean.TRUE);
        lessons.save(userId, p);

        UserStats s = stats.recordLessonComplete(userId, tz, xp, first);
        int streak = StreakService.displayStreak(new StreakService.StreakState(s.getCurrentStreak(),
                s.getLongestStreak(), s.getLastActiveLocalDate() == null ? null : LocalDate.parse(s.getLastActiveLocalDate())),
                UserTime.localDate(now, tz));

        Integer nextDay = day < content.snapshot().lessonsByDay().size() ? day + 1 : null;
        LocalDate nextUnlocksOn = null;
        if (nextDay != null) {
            UnlockPolicy.Station next = state(userId).stations().get(nextDay - 1);
            nextUnlocksOn = next.status() == StationStatus.UNLOCKS_TOMORROW ? next.unlocksOn() : null;
        }
        boolean certificate = lesson.kind() == LessonKind.FINAL && passed;
        return new LessonDtos.LessonCompletion(day, score, xp, streak, nextDay, nextUnlocksOn, certificate);
    }

    /** Mean of (new-word quiz accuracy × 100, each exercise's best score in this run). */
    static int lessonScore(LessonProgress p) {
        List<Double> parts = new ArrayList<>();
        if (p.getQuizAnswers() > 0) {
            parts.add(100.0 * p.getQuizValue() / p.getQuizAnswers());
        }
        for (String exId : p.getExerciseIds()) {
            parts.add((double) p.getExerciseScores().getOrDefault(exId, 0));
        }
        if (parts.isEmpty()) {
            return 100;
        }
        return (int) Math.round(parts.stream().mapToDouble(Double::doubleValue).average().orElse(0));
    }

    private LessonProgress requireStarted(String userId, int day) {
        return lessons.find(userId, day).orElseThrow(() -> {
            UnlockPolicy.Station s = state(userId).stations().get(day - 1);
            if (s.status() == StationStatus.LOCKED || s.status() == StationStatus.UNLOCKS_TOMORROW) {
                return ApiException.lessonLocked("Day " + day + " is locked");
            }
            return ApiException.conflictValidation("Start the lesson first (POST /lessons/" + day + "/start)");
        });
    }

    private LessonDtos.LessonRun toRun(LessonProgress p, StationStatus status) {
        List<String> reviewWords = p.getResolvedReview() == null ? List.of() : p.getResolvedReview().wordIds();
        return new LessonDtos.LessonRun(p.getDay(), status, new LinkedHashMap<>(p.getSteps()),
                p.getWarmupWordIds(), p.getExerciseIds(), reviewWords, new LinkedHashMap<>(p.getExerciseScores()));
    }
}
