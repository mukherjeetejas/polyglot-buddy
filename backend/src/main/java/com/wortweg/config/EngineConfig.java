package com.wortweg.config;

import java.time.Duration;
import java.util.List;

/**
 * Every tunable number of the learning engine (06-learning-engine.md) lives here.
 * Plain class with no Spring dependency so the pure algorithms can use it in unit tests.
 */
public final class EngineConfig {

    // §1 Leitner boxes
    public static final int MAX_BOX = 6;
    public static final int MIN_BOX_AFTER_WRONG = 1;
    public static final int WRONG_BOX_DROP = 2;
    public static final List<Duration> BOX_INTERVALS = List.of(
            Duration.ZERO,
            Duration.ofMinutes(10),
            Duration.ofDays(1),
            Duration.ofDays(2),
            Duration.ofDays(4),
            Duration.ofDays(8),
            Duration.ofDays(16));
    public static final Duration WRONG_RETRY_INTERVAL = Duration.ofMinutes(10);
    public static final int LEARNING_MAX_BOX = 2;
    public static final int MASTERED_STREAK = 3;

    // §2 Recent accuracy & weak words
    public static final int HISTORY_SIZE = 10;
    public static final List<Double> RECENCY_WEIGHTS = List.of(1.0, 0.8, 0.6, 0.4, 0.2);
    public static final double ALMOST_VALUE = 0.5;
    public static final int WEAK_MIN_ANSWERS = 2;
    public static final double WEAK_ACCURACY_THRESHOLD = 0.6;
    public static final int WEAK_CONSECUTIVE_WRONG = 2;
    public static final double WEAKNESS_CONSECUTIVE_WEIGHT = 0.15;

    // §3 Session builder
    public static final int DEFAULT_SESSION_SIZE = 20;
    public static final int MAX_SESSION_SIZE = 50;
    public static final double WEAK_SHARE = 0.3;
    public static final Duration RECENT_WINDOW = Duration.ofDays(3);
    public static final double ARTICLE_MODE_CHANCE_LOW_BOX = 0.3;
    public static final int CHOICE_OPTIONS = 4;
    public static final int MAX_INTRODUCE_BATCH = 20;

    // §4 Answer checking
    public static final int LEVENSHTEIN_MIN_TARGET_LENGTH = 5; // "longer than 4 chars"
    public static final int XP_CORRECT = 2;
    public static final int XP_ALMOST = 1;

    // §5 Graders
    public static final int PASS_SCORE = 70;
    public static final double DICTATION_CORRECT_THRESHOLD = 0.85;
    public static final double DICTATION_UMLAUT_FLOOR = 0.9;
    public static final int RUBRIC_LENGTH_MAX = 20;
    public static final int RUBRIC_LENGTH_TOO_LONG = 10;
    public static final int RUBRIC_REQUIRED_MAX = 30;
    public static final int RUBRIC_SENTENCES_MAX = 15;
    public static final int RUBRIC_GERMAN_MAX = 15;
    public static final double RUBRIC_GERMAN_FULL = 0.95;
    public static final double RUBRIC_GERMAN_ZERO = 0.6;
    public static final int RUBRIC_CAPITALS_MAX = 20;
    /** Type-token ratio at or above which a text gets full variety credit (06 §5). */
    public static final double RUBRIC_TTR_FULL = 0.5;
    /** Type-token ratio at or below which a text gets no variety credit (06 §5). */
    public static final double RUBRIC_TTR_ZERO = 0.2;
    public static final int AI_SCORE_ADJ_MIN = -20;
    public static final int AI_SCORE_ADJ_MAX = 10;
    public static final int AI_MAX_TOKENS = 1500;
    public static final int WRITING_MAX_CHARS = 2000;

    // §6 XP & streak
    public static final int XP_FIRST_PASS_BONUS = 5;
    public static final int XP_LESSON_BASE = 30;
    public static final int LESSON_SCORE_XP_DIVISOR = 5;
    public static final int EXERCISE_SCORE_XP_DIVISOR = 10;
    public static final Duration ACTIVITY_GAP_CAP = Duration.ofMinutes(10);

    // §7/§8 Lessons
    public static final int TRACK_DAYS = 100;
    public static final int WARMUP_MAX_WORDS = 12;
    public static final int FINAL_PASS_SCORE = 70;

    // Stats
    public static final int HISTORY_DAYS = 90;
    public static final int ACTIVITY_DEFAULT_DAYS = 84;
    public static final int MAX_ATTEMPTS_LISTED = 20;

    private EngineConfig() {
    }

    public static Duration intervalForBox(int box) {
        return BOX_INTERVALS.get(Math.max(0, Math.min(box, MAX_BOX)));
    }
}
