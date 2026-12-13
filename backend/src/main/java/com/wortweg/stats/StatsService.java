package com.wortweg.stats;

import com.wortweg.common.ApiException;
import com.wortweg.common.UserTime;
import com.wortweg.config.EngineConfig;
import com.wortweg.content.ContentService;
import com.wortweg.content.ExerciseType;
import com.wortweg.lesson.LessonProgressRepository;
import com.wortweg.vocab.RecentAccuracy;
import com.wortweg.vocab.WordProgress;
import com.wortweg.vocab.WordProgressRepository;
import com.wortweg.vocab.WordStatus;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/** Read side of the stats endpoints. */
@Service
public class StatsService {

    private final StatsRepository repo;
    private final StatsWriter writer;
    private final WordProgressRepository wordProgress;
    private final LessonProgressRepository lessons;
    private final ContentService content;
    private final com.wortweg.user.UserService users;
    private final Clock clock;

    public StatsService(StatsRepository repo, StatsWriter writer, WordProgressRepository wordProgress,
                        LessonProgressRepository lessons, ContentService content, com.wortweg.user.UserService users,
                        Clock clock) {
        this.repo = repo;
        this.writer = writer;
        this.wordProgress = wordProgress;
        this.lessons = lessons;
        this.content = content;
        this.users = users;
        this.clock = clock;
    }

    public StatsDtos.Overview overview(String userId) {
        Instant now = clock.instant();
        LocalDate today = UserTime.today(clock, users.timezone(userId));
        UserStats s = writer.ensureStats(userId);
        List<WordProgress> all = wordProgress.findAll(userId);

        Map<WordStatus, Integer> byStatus = new EnumMap<>(WordStatus.class);
        for (WordStatus st : WordStatus.values()) {
            byStatus.put(st, 0);
        }
        int dueNow = 0;
        int weak = 0;
        for (WordProgress p : all) {
            byStatus.merge(p.getStatus() == null ? WordStatus.LEARNING : p.getStatus(), 1, Integer::sum);
            if (p.getDueAt() != null && !p.getDueAt().isAfter(now)) {
                dueNow++;
            }
            if (RecentAccuracy.isWeak(p)) {
                weak++;
            }
        }
        int totalWords = content.snapshot().counts().words();
        byStatus.put(WordStatus.NOT_INTRODUCED, Math.max(0, totalWords - all.size()));

        int totalLessons = Math.max(1, content.snapshot().counts().lessons());
        int completed = (int) lessons.countCompleted(userId);
        int trackPercent = (int) Math.round(100.0 * completed / totalLessons);

        int streak = StreakService.displayStreak(new StreakService.StreakState(s.getCurrentStreak(), s.getLongestStreak(),
                s.getLastActiveLocalDate() == null ? null : LocalDate.parse(s.getLastActiveLocalDate())), today);

        UserStats.Skills k = s.getSkills();
        StatsDtos.Skills skills = new StatsDtos.Skills(
                new StatsDtos.ExerciseSkill(k.getReading().getAvg(), k.getReading().getAttempts()),
                new StatsDtos.ExerciseSkill(k.getWriting().getAvg(), k.getWriting().getAttempts()),
                new StatsDtos.ExerciseSkill(k.getListening().getAvg(), k.getListening().getAttempts()),
                new StatsDtos.VocabSkill(k.getVocab().getAccuracy(), k.getVocab().getAnswers()));

        Map<WordStatus, Integer> ordered = new LinkedHashMap<>(byStatus);
        return new StatsDtos.Overview(s.getXp(), streak, s.getLongestStreak(), completed, trackPercent, ordered,
                dueNow, weak, skills);
    }

    public List<StatsDtos.Activity> activity(String userId, LocalDate from, LocalDate to) {
        LocalDate today = UserTime.today(clock, users.timezone(userId));
        LocalDate end = to == null ? today : to;
        LocalDate start = from == null ? end.minusDays(EngineConfig.ACTIVITY_DEFAULT_DAYS - 1L) : from;
        if (start.isAfter(end)) {
            throw ApiException.validation("from", "must not be after 'to'");
        }
        if (ChronoUnit.DAYS.between(start, end) > 400) {
            throw ApiException.validation("from", "range must be at most 400 days");
        }
        return repo.findDays(userId, start.toString(), end.toString()).stream()
                .map(d -> new StatsDtos.Activity(d.getDate(), d.getXp(), d.getAnswers(), d.getMinutes()))
                .toList();
    }

    public List<StatsDtos.Point> history(String userId, String metric, ExerciseType type) {
        String tz = users.timezone(userId);
        LocalDate today = UserTime.today(clock, tz);
        LocalDate start = today.minusDays(EngineConfig.HISTORY_DAYS - 1L);
        if (metric == null) {
            metric = "vocabAccuracy";
        }
        return switch (metric) {
            case "vocabAccuracy" -> repo.findDays(userId, start.toString(), today.toString()).stream()
                    .filter(d -> d.getAnswers() > 0)
                    .map(d -> new StatsDtos.Point(d.getDate(), round3(d.getVocabCorrect() / d.getAnswers())))
                    .toList();
            case "skillScore" -> repo.findDays(userId, start.toString(), today.toString()).stream()
                    .map(d -> {
                        long sum = 0;
                        int count = 0;
                        for (Map.Entry<String, ActivityDay.ScoreAgg> e : d.getSkillScores().entrySet()) {
                            if (type == null || type.name().equals(e.getKey())) {
                                sum += e.getValue().getSum();
                                count += e.getValue().getCount();
                            }
                        }
                        return count == 0 ? null : new StatsDtos.Point(d.getDate(), round3((double) sum / count));
                    })
                    .filter(p -> p != null)
                    .toList();
            case "wordsIntroduced" -> wordsIntroducedCumulative(userId, tz, start, today);
            default -> throw ApiException.validation("metric", "must be vocabAccuracy, wordsIntroduced or skillScore");
        };
    }

    /** Cumulative number of introduced words at the end of each day (every day in the window). */
    private List<StatsDtos.Point> wordsIntroducedCumulative(String userId, String tz, LocalDate start, LocalDate end) {
        TreeMap<LocalDate, Integer> perDay = new TreeMap<>();
        int before = 0;
        for (WordProgress p : wordProgress.findAll(userId)) {
            if (p.getIntroducedAt() == null) {
                continue;
            }
            LocalDate d = UserTime.localDate(p.getIntroducedAt(), tz);
            if (d.isBefore(start)) {
                before++;
            } else {
                perDay.merge(d, 1, Integer::sum);
            }
        }
        List<StatsDtos.Point> out = new ArrayList<>();
        int running = before;
        for (LocalDate d = start; !d.isAfter(end); d = d.plusDays(1)) {
            running += perDay.getOrDefault(d, 0);
            out.add(new StatsDtos.Point(d.toString(), running));
        }
        return out;
    }

    private static double round3(double v) {
        return Math.round(v * 1000.0) / 1000.0;
    }
}
