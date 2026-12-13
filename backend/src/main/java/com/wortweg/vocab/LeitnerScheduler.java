package com.wortweg.vocab;

import com.wortweg.config.EngineConfig;

import java.time.Instant;
import java.util.List;

/** Leitner boxes, due dates and word status (06 §1). Pure. */
public final class LeitnerScheduler {

    public record Outcome(int oldBox, int newBox, WordStatus oldStatus, WordStatus newStatus,
                          boolean wasWeak, boolean isWeak) {
        /** Status went up (LEARNING → REVIEW → MASTERED). */
        public boolean promoted() {
            return newStatus.ordinal() > oldStatus.ordinal();
        }

        public boolean becameWeak() {
            return !wasWeak && isWeak;
        }
    }

    private LeitnerScheduler() {
    }

    /** New/introduced word: box 0, due now. */
    public static void introduce(WordProgress p, Instant now) {
        p.setBox(0);
        p.setDueAt(now);
        p.setStatus(WordStatus.LEARNING);
        p.setIntroducedAt(now);
        p.setRecentAccuracy(null);
        p.setTimesSeen(0);
        p.setTimesCorrect(0);
        p.setConsecutiveWrong(0);
    }

    /**
     * Applies an answer. "Almost" counts as correct for the box (and history {@code correct=true}),
     * but as 0.5 in the accuracy.
     */
    public static Outcome applyAnswer(WordProgress p, boolean correct, boolean almost, VocabMode mode,
                                      long responseMs, Instant now) {
        int oldBox = p.getBox();
        WordStatus oldStatus = p.getStatus() == null ? WordStatus.LEARNING : p.getStatus();
        boolean wasWeak = RecentAccuracy.isWeak(p);

        boolean isAlmost = correct && almost;
        List<WordProgress.HistoryEntry> history = p.getHistory();
        history.add(0, new WordProgress.HistoryEntry(now, correct, isAlmost, mode, Math.max(0, responseMs)));
        while (history.size() > EngineConfig.HISTORY_SIZE) {
            history.remove(history.size() - 1);
        }

        p.setTimesSeen(p.getTimesSeen() + 1);
        if (correct) {
            int box = Math.min(oldBox + 1, EngineConfig.MAX_BOX);
            p.setBox(box);
            p.setDueAt(now.plus(EngineConfig.intervalForBox(box)));
            p.setTimesCorrect(p.getTimesCorrect() + 1);
            p.setConsecutiveWrong(0);
        } else {
            int box = Math.max(oldBox - EngineConfig.WRONG_BOX_DROP, EngineConfig.MIN_BOX_AFTER_WRONG);
            p.setBox(box);
            p.setDueAt(now.plus(EngineConfig.WRONG_RETRY_INTERVAL));
            p.setConsecutiveWrong(p.getConsecutiveWrong() + 1);
        }
        p.setRecentAccuracy(RecentAccuracy.compute(history));
        p.setStatus(statusFor(p.getBox(), history));
        p.setLastSeenAt(now);
        return new Outcome(oldBox, p.getBox(), oldStatus, p.getStatus(), wasWeak, RecentAccuracy.isWeak(p));
    }

    /** box ≤ 2 → LEARNING; 3–5 → REVIEW; box 6 and last 3 answers correct → MASTERED (else REVIEW). */
    public static WordStatus statusFor(int box, List<WordProgress.HistoryEntry> history) {
        if (box <= EngineConfig.LEARNING_MAX_BOX) {
            return WordStatus.LEARNING;
        }
        if (box >= EngineConfig.MAX_BOX && lastNCorrect(history, EngineConfig.MASTERED_STREAK)) {
            return WordStatus.MASTERED;
        }
        return WordStatus.REVIEW;
    }

    private static boolean lastNCorrect(List<WordProgress.HistoryEntry> history, int n) {
        if (history == null || history.size() < n) {
            return false;
        }
        for (int i = 0; i < n; i++) {
            if (!history.get(i).correct()) {
                return false;
            }
        }
        return true;
    }
}
