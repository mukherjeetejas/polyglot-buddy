package com.wortweg.exercise;

import com.wortweg.config.EngineConfig;

import java.util.List;

/** Output of the AUTO graders. Score is an integer 0–100. */
public record GradeResult(int score, List<ItemResult> itemResults) {

    public boolean passed() {
        return score >= EngineConfig.PASS_SCORE;
    }

    static double round2(double d) {
        return Math.round(d * 100.0) / 100.0;
    }
}
