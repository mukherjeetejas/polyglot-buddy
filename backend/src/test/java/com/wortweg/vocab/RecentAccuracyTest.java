package com.wortweg.vocab;

import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

/** 06 §2: weighted recent accuracy & weak words. */
class RecentAccuracyTest {

    private static final Instant T = Instant.parse("2026-12-14T10:00:00Z");

    private static WordProgress.HistoryEntry e(boolean correct, boolean almost) {
        return new WordProgress.HistoryEntry(T, correct, almost, VocabMode.EN_TO_DE_TYPE, 1000);
    }

    @Test
    void noHistoryIsNull() {
        assertThat(RecentAccuracy.compute(List.of())).isNull();
    }

    @Test
    void weightsNewestFirstOverFive() {
        // newest → oldest: correct, wrong, correct, wrong, correct
        List<WordProgress.HistoryEntry> h = List.of(e(true, false), e(false, false), e(true, false),
                e(false, false), e(true, false));
        // (1.0 + 0.6 + 0.2) / 3.0
        assertThat(RecentAccuracy.compute(h)).isCloseTo(1.8 / 3.0, within(1e-9));
    }

    @Test
    void onlyNewestFiveCount() {
        List<WordProgress.HistoryEntry> h = new ArrayList<>(List.of(e(true, false), e(true, false), e(true, false),
                e(true, false), e(true, false)));
        h.add(e(false, false));
        h.add(e(false, false));
        assertThat(RecentAccuracy.compute(h)).isEqualTo(1.0);
    }

    @Test
    void almostCountsHalf() {
        assertThat(RecentAccuracy.compute(List.of(e(true, true), e(true, false))))
                .isCloseTo((0.5 * 1.0 + 1 * 0.8) / 1.8, within(1e-9));
    }

    @Test
    void weakNeedsTwoAnswersBelowSixtyPercent() {
        assertThat(RecentAccuracy.isWeak(1, 0.0, 1)).as("one wrong answer isn't weak").isFalse();
        assertThat(RecentAccuracy.isWeak(2, 0.59, 0)).isTrue();
        assertThat(RecentAccuracy.isWeak(2, 0.6, 0)).isFalse();
        assertThat(RecentAccuracy.isWeak(5, 0.9, 2)).as("two consecutive wrong").isTrue();
    }

    @Test
    void weaknessScoreFormula() {
        assertThat(RecentAccuracy.weaknessScore(0.4, 2)).isCloseTo(0.6 + 0.3, within(1e-9));
        assertThat(RecentAccuracy.weaknessScore(1.0, 0)).isZero();
    }
}
