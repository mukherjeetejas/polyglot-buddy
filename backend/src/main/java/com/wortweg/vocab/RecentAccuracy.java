package com.wortweg.vocab;

import com.wortweg.config.EngineConfig;

import java.util.List;

/** Weighted recent accuracy and weak-word detection (06 §2). Pure. */
public final class RecentAccuracy {

    private RecentAccuracy() {
    }

    public static double value(WordProgress.HistoryEntry e) {
        if (!e.correct()) {
            return 0.0;
        }
        return e.almost() ? EngineConfig.ALMOST_VALUE : 1.0;
    }

    /** Σ wᵢ·valueᵢ / Σ wᵢ over the newest 5 answers (history is newest first); null if no answers. */
    public static Double compute(List<WordProgress.HistoryEntry> history) {
        if (history == null || history.isEmpty()) {
            return null;
        }
        List<Double> weights = EngineConfig.RECENCY_WEIGHTS;
        int n = Math.min(history.size(), weights.size());
        double num = 0;
        double den = 0;
        for (int i = 0; i < n; i++) {
            num += weights.get(i) * value(history.get(i));
            den += weights.get(i);
        }
        return num / den;
    }

    /** Weak: ≥ 2 answers and accuracy &lt; 0.6, or ≥ 2 consecutive wrong answers. */
    public static boolean isWeak(int answers, Double recentAccuracy, int consecutiveWrong) {
        if (consecutiveWrong >= EngineConfig.WEAK_CONSECUTIVE_WRONG) {
            return true;
        }
        return answers >= EngineConfig.WEAK_MIN_ANSWERS
                && recentAccuracy != null
                && recentAccuracy < EngineConfig.WEAK_ACCURACY_THRESHOLD;
    }

    public static boolean isWeak(WordProgress p) {
        return isWeak(p.getHistory().size(), p.getRecentAccuracy(), p.getConsecutiveWrong());
    }

    /** (1 − recentAccuracy) + 0.15·consecutiveWrong; higher = weaker. */
    public static double weaknessScore(Double recentAccuracy, int consecutiveWrong) {
        double acc = recentAccuracy == null ? 1.0 : recentAccuracy;
        return (1 - acc) + EngineConfig.WEAKNESS_CONSECUTIVE_WEIGHT * consecutiveWrong;
    }

    public static double weaknessScore(WordProgress p) {
        return weaknessScore(p.getRecentAccuracy(), p.getConsecutiveWrong());
    }
}
