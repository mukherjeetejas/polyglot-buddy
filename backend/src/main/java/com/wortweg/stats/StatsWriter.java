package com.wortweg.stats;

import com.wortweg.common.UserTime;
import com.wortweg.config.EngineConfig;
import com.wortweg.content.ExerciseType;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.function.Consumer;

/**
 * Write-side stats: updates {@code user_stats} and {@code activity_days} in the same service call as the
 * action (vocab answer, attempt, lesson complete).
 */
@Service
public class StatsWriter {

    private final StatsRepository repo;
    private final Clock clock;

    public StatsWriter(StatsRepository repo, Clock clock) {
        this.repo = repo;
        this.clock = clock;
    }

    public UserStats ensureStats(String userId) {
        return repo.findStats(userId).orElseGet(() -> repo.saveStats(userId, new UserStats(userId)));
    }

    public UserStats recordVocabAnswer(String userId, String timezone, int xp, double value, int masteredDelta) {
        return apply(userId, timezone, xp,
                s -> {
                    s.getSkills().getVocab().add(value);
                    s.setWordsMastered(Math.max(0, s.getWordsMastered() + masteredDelta));
                },
                d -> {
                    d.setAnswers(d.getAnswers() + 1);
                    d.setVocabCorrect(d.getVocabCorrect() + value);
                });
    }

    public UserStats recordWordsIntroduced(String userId, String timezone, int count) {
        if (count <= 0) {
            return ensureStats(userId);
        }
        return apply(userId, timezone, 0,
                s -> s.setWordsIntroduced(s.getWordsIntroduced() + count),
                d -> d.setWordsIntroduced(d.getWordsIntroduced() + count));
    }

    public UserStats recordAttempt(String userId, String timezone, ExerciseType type, int score, int xp) {
        return apply(userId, timezone, xp,
                s -> s.getSkills().forType(type.name()).add(score),
                d -> d.getSkillScores().computeIfAbsent(type.name(), k -> new ActivityDay.ScoreAgg()).add(score));
    }

    public UserStats recordLessonComplete(String userId, String timezone, int xp, boolean firstCompletion) {
        return apply(userId, timezone, xp,
                s -> {
                    if (firstCompletion) {
                        s.setLessonsCompleted(s.getLessonsCompleted() + 1);
                    }
                },
                d -> {
                });
    }

    public void markTrackStarted(String userId) {
        UserStats s = ensureStats(userId);
        if (s.getTrackStartedAt() == null) {
            s.setTrackStartedAt(clock.instant());
            repo.saveStats(userId, s);
        }
    }

    private UserStats apply(String userId, String timezone, int xp, Consumer<UserStats> statsChange,
                            Consumer<ActivityDay> dayChange) {
        Instant now = clock.instant();
        LocalDate today = UserTime.localDate(now, timezone);

        UserStats stats = repo.findStats(userId).orElseGet(() -> new UserStats(userId));
        statsChange.accept(stats);
        if (xp > 0) {
            stats.setXp(stats.getXp() + xp);
            StreakService.StreakState next = StreakService.onXpAction(new StreakService.StreakState(
                    stats.getCurrentStreak(), stats.getLongestStreak(),
                    stats.getLastActiveLocalDate() == null ? null : LocalDate.parse(stats.getLastActiveLocalDate())),
                    today);
            stats.setCurrentStreak(next.current());
            stats.setLongestStreak(next.longest());
            stats.setLastActiveLocalDate(next.lastActive() == null ? null : next.lastActive().toString());
        }
        UserStats saved = repo.saveStats(userId, stats);

        String date = today.toString();
        try {
            saveDay(userId, date, now, xp, dayChange);
        } catch (DuplicateKeyException race) {
            saveDay(userId, date, now, xp, dayChange); // concurrent first insert: retry as update
        }
        return saved;
    }

    private void saveDay(String userId, String date, Instant now, int xp, Consumer<ActivityDay> dayChange) {
        ActivityDay day = repo.findDay(userId, date).orElseGet(() -> new ActivityDay(userId, date));
        if (day.getFirstActivityAt() == null) {
            day.setFirstActivityAt(now);
        }
        if (day.getLastActivityAt() != null && now.isAfter(day.getLastActivityAt())) {
            Duration gap = Duration.between(day.getLastActivityAt(), now);
            if (gap.compareTo(EngineConfig.ACTIVITY_GAP_CAP) > 0) {
                gap = EngineConfig.ACTIVITY_GAP_CAP;
            }
            day.setActiveSeconds(day.getActiveSeconds() + gap.toSeconds());
        }
        day.setLastActivityAt(now);
        day.setMinutes((int) Math.round(day.getActiveSeconds() / 60.0));
        day.setXp(day.getXp() + Math.max(0, xp));
        dayChange.accept(day);
        repo.saveDay(userId, day);
    }
}
