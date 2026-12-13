package com.wortweg.exercise;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.wortweg.common.ApiException;
import com.wortweg.config.EngineConfig;
import com.wortweg.content.ContentService;
import com.wortweg.content.ContentSnapshot;
import com.wortweg.content.Exercise;
import com.wortweg.content.ExerciseType;
import com.wortweg.content.Level;
import com.wortweg.content.Word;
import com.wortweg.lesson.LessonProgress;
import com.wortweg.lesson.LessonProgressRepository;
import com.wortweg.stats.StatsWriter;
import com.wortweg.user.UserService;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;

@Service
public class ExerciseService {

    private final ExerciseAttemptRepository attempts;
    private final LessonProgressRepository lessons;
    private final ContentService content;
    private final WritingAiGrader aiGrader;
    private final StatsWriter stats;
    private final UserService users;
    private final ObjectMapper objectMapper;
    private final Clock clock;

    public ExerciseService(ExerciseAttemptRepository attempts, LessonProgressRepository lessons, ContentService content,
                           WritingAiGrader aiGrader, StatsWriter stats, UserService users, ObjectMapper objectMapper,
                           Clock clock) {
        this.attempts = attempts;
        this.lessons = lessons;
        this.content = content;
        this.aiGrader = aiGrader;
        this.stats = stats;
        this.users = users;
        this.objectMapper = objectMapper;
        this.clock = clock;
    }

    public ExerciseDtos.AttemptResult submit(String userId, String exerciseId, ExerciseDtos.AttemptRequest req) {
        Exercise ex = content.exercise(exerciseId);
        Answers answers = sanitize(req.answers(), ex);
        ContentSnapshot snap = content.snapshot();

        ExerciseAttempt attempt = new ExerciseAttempt();
        attempt.setUserId(userId);
        attempt.setExerciseId(ex.id());
        attempt.setType(ex.type());
        attempt.setLevel(ex.level());
        attempt.setLessonDay(req.lessonDay());
        attempt.setDurationSec(req.durationSec());
        attempt.setSubmittedAt(clock.instant());

        switch (ex.type()) {
            case READING -> {
                if (!(answers instanceof Answers.Reading r)) {
                    throw kindMismatch(ex);
                }
                GradeResult g = ReadingGrader.grade(ex.reading(), r.choices());
                attempt.setScore(g.score());
                attempt.setItemResults(g.itemResults());
                attempt.setGraderType("AUTO");
            }
            case LISTENING -> {
                if (!(answers instanceof Answers.Listening l)) {
                    throw kindMismatch(ex);
                }
                GradeResult g = ListeningGrader.grade(ex.listening(), l.responses());
                attempt.setScore(g.score());
                attempt.setItemResults(g.itemResults());
                attempt.setGraderType("AUTO");
            }
            case WRITING -> {
                if (!(answers instanceof Answers.Writing w)) {
                    throw kindMismatch(ex);
                }
                String text = w.text() == null ? "" : w.text();
                if (text.length() > EngineConfig.WRITING_MAX_CHARS) {
                    throw ApiException.validation("answers.text",
                            "must be at most " + EngineConfig.WRITING_MAX_CHARS + " characters");
                }
                List<Word> required = resolve(snap, ex.writing().requiredWordIds());
                List<Word> exerciseWords = resolve(snap, ex.wordIds());
                WritingRubricGrader.Rubric rubric = WritingRubricGrader.grade(ex.writing(), text, required, exerciseWords);
                int score = rubric.total();
                String graderType = "RUBRIC";
                AiFeedback ai = null;
                String reason = null;
                if (text.isBlank()) {
                    reason = aiGrader.isEnabled() ? "No text to review" : "AI feedback is not configured on this server";
                } else {
                    // Exactly one AI call per attempt; the result is stored with the attempt.
                    WritingAiGrader.Outcome outcome = aiGrader.review(ex, text, required);
                    ai = outcome.feedback();
                    reason = outcome.unavailableReason();
                }
                if (ai != null) {
                    score = Math.max(0, Math.min(100, score + ai.scoreAdjustment()));
                    graderType = "RUBRIC+AI";
                }
                attempt.setScore(score);
                attempt.setGraderType(graderType);
                attempt.setWritingFeedback(new WritingFeedback(WritingFeedback.rubricOf(rubric), ai, reason));
            }
        }
        attempt.setPassed(attempt.getScore() >= EngineConfig.PASS_SCORE);
        attempt.setAnswers(objectMapper.convertValue(answers, new TypeReference<Map<String, Object>>() { }));

        Optional<ExerciseAttempt> bestBefore = attempts.findBest(userId, ex.id());
        boolean passedBefore = attempts.anyPassed(userId, ex.id());
        boolean isBest = bestBefore.isEmpty() || attempt.getScore() > bestBefore.get().getScore();
        int xp = (int) Math.round(attempt.getScore() / (double) EngineConfig.EXERCISE_SCORE_XP_DIVISOR)
                + (attempt.isPassed() && !passedBefore ? EngineConfig.XP_FIRST_PASS_BONUS : 0);
        attempt.setXpEarned(xp);
        attempt = attempts.insert(userId, attempt);

        stats.recordAttempt(userId, users.timezone(userId), ex.type(), attempt.getScore(), xp);
        if (req.lessonDay() != null) {
            recordLessonScore(userId, req.lessonDay(), ex.id(), attempt.getScore());
        }
        return toResult(attempt, ex, isBest);
    }

    private void recordLessonScore(String userId, int day, String exerciseId, int score) {
        lessons.find(userId, day)
                .filter(lp -> lp.getStatus() == LessonProgress.Status.IN_PROGRESS)
                .filter(lp -> lp.getExerciseIds().contains(exerciseId))
                .ifPresent(lp -> {
                    lp.getExerciseScores().merge(exerciseId, score, Math::max);
                    lessons.save(userId, lp);
                });
    }

    public List<ExerciseDtos.AttemptResult> listAttempts(String userId, String exerciseId) {
        Exercise ex = content.exercise(exerciseId);
        String bestId = attempts.findBest(userId, ex.id()).map(ExerciseAttempt::getId).orElse(null);
        return attempts.findRecent(userId, ex.id(), EngineConfig.MAX_ATTEMPTS_LISTED).stream()
                .map(a -> toResult(a, ex, a.getId().equals(bestId)))
                .toList();
    }

    public List<ExerciseDtos.ExerciseProgressView> progress(String userId, ExerciseType type, Level level) {
        Map<String, Agg> byExercise = new LinkedHashMap<>();
        for (ExerciseAttempt a : attempts.findAllSummaries(userId)) {
            if (type != null && a.getType() != type) {
                continue;
            }
            if (level != null && a.getLevel() != level) {
                continue;
            }
            byExercise.computeIfAbsent(a.getExerciseId(), k -> new Agg()).add(a);
        }
        return byExercise.entrySet().stream()
                .sorted(Map.Entry.comparingByKey())
                .map(e -> new ExerciseDtos.ExerciseProgressView(e.getKey(), e.getValue().best, e.getValue().count,
                        e.getValue().last, e.getValue().passed))
                .toList();
    }

    private static final class Agg {
        int best;
        int count;
        Instant last;
        boolean passed;

        void add(ExerciseAttempt a) {
            best = count == 0 ? a.getScore() : Math.max(best, a.getScore());
            count++;
            if (last == null || (a.getSubmittedAt() != null && a.getSubmittedAt().isAfter(last))) {
                last = a.getSubmittedAt();
            }
            passed |= a.isPassed();
        }
    }

    private ExerciseDtos.AttemptResult toResult(ExerciseAttempt a, Exercise ex, boolean isBest) {
        ExerciseDtos.Reveal reveal = switch (ex.type()) {
            case READING -> new ExerciseDtos.Reveal(ex.reading().passageEn(), null, null);
            case LISTENING -> new ExerciseDtos.Reveal(null, ex.listening().audioText(), null);
            case WRITING -> new ExerciseDtos.Reveal(null, null, ex.writing().modelAnswerDe());
        };
        return new ExerciseDtos.AttemptResult(a.getId(), a.getExerciseId(), a.getType(), a.getSubmittedAt(),
                a.getScore(), a.isPassed(), a.getGraderType(), isBest, a.getItemResults(), reveal,
                a.getWritingFeedback(), a.getXpEarned());
    }

    /** Keeps only answers for known question/item ids (so stored keys are always safe). */
    static Answers sanitize(Answers answers, Exercise ex) {
        if (answers instanceof Answers.Reading r && ex.reading() != null) {
            Map<String, Integer> out = new LinkedHashMap<>();
            Map<String, Integer> in = r.choices() == null ? Map.of() : r.choices();
            ex.reading().questions().forEach(q -> {
                if (in.get(q.id()) != null) {
                    out.put(q.id(), in.get(q.id()));
                }
            });
            return new Answers.Reading(out);
        }
        if (answers instanceof Answers.Listening l && ex.listening() != null) {
            Map<String, Object> out = new LinkedHashMap<>();
            Map<String, Object> in = l.responses() == null ? Map.of() : l.responses();
            ex.listening().items().forEach(i -> {
                Object v = in.get(i.id());
                if (v instanceof Number) {
                    out.put(i.id(), v);
                } else if (v != null) {
                    String t = String.valueOf(v);
                    out.put(i.id(), t.length() > 500 ? t.substring(0, 500) : t);
                }
            });
            return new Answers.Listening(out);
        }
        return answers;
    }

    private static List<Word> resolve(ContentSnapshot snap, List<String> ids) {
        if (ids == null) {
            return List.of();
        }
        return ids.stream().map(snap.wordsById()::get).filter(Objects::nonNull).toList();
    }

    private static ApiException kindMismatch(Exercise ex) {
        return ApiException.validation("answers.kind", "must be " + ex.type() + " for exercise " + ex.id());
    }
}
