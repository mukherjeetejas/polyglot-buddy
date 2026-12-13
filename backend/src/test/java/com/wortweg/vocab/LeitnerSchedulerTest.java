package com.wortweg.vocab;

import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;

/** 06 §1: Leitner boxes & due dates. */
class LeitnerSchedulerTest {

    private static final Instant NOW = Instant.parse("2026-12-14T10:00:00Z");

    private WordProgress fresh() {
        WordProgress p = new WordProgress("u1", "w1");
        LeitnerScheduler.introduce(p, NOW);
        return p;
    }

    @Test
    void introducedWordIsBoxZeroDueNow() {
        WordProgress p = fresh();
        assertThat(p.getBox()).isZero();
        assertThat(p.getDueAt()).isEqualTo(NOW);
        assertThat(p.getStatus()).isEqualTo(WordStatus.LEARNING);
        assertThat(p.getIntroducedAt()).isEqualTo(NOW);
    }

    @Test
    void correctMovesUpOneBoxWithItsInterval() {
        WordProgress p = fresh();
        Duration[] expected = {Duration.ofMinutes(10), Duration.ofDays(1), Duration.ofDays(2), Duration.ofDays(4),
                Duration.ofDays(8), Duration.ofDays(16)};
        for (int i = 0; i < 6; i++) {
            LeitnerScheduler.applyAnswer(p, true, false, VocabMode.EN_TO_DE_TYPE, 1000, NOW);
            assertThat(p.getBox()).isEqualTo(i + 1);
            assertThat(p.getDueAt()).isEqualTo(NOW.plus(expected[i]));
        }
        LeitnerScheduler.applyAnswer(p, true, false, VocabMode.EN_TO_DE_TYPE, 1000, NOW);
        assertThat(p.getBox()).as("capped at 6").isEqualTo(6);
        assertThat(p.getDueAt()).isEqualTo(NOW.plus(Duration.ofDays(16)));
    }

    @Test
    void almostAlsoMovesUpButCountsHalfInAccuracy() {
        WordProgress p = fresh();
        LeitnerScheduler.applyAnswer(p, true, true, VocabMode.EN_TO_DE_TYPE, 1000, NOW);
        assertThat(p.getBox()).isEqualTo(1);
        assertThat(p.getRecentAccuracy()).isEqualTo(0.5);
        assertThat(p.getHistory().get(0).almost()).isTrue();
        assertThat(p.getHistory().get(0).correct()).isTrue();
    }

    @Test
    void wrongDropsTwoBoxesButNotBelowOneAndIsDueIn10Minutes() {
        WordProgress p = fresh();
        p.setBox(5);
        LeitnerScheduler.applyAnswer(p, false, false, VocabMode.EN_TO_DE_TYPE, 1000, NOW);
        assertThat(p.getBox()).isEqualTo(3);
        assertThat(p.getDueAt()).isEqualTo(NOW.plus(Duration.ofMinutes(10)));
        assertThat(p.getConsecutiveWrong()).isEqualTo(1);

        p.setBox(2);
        LeitnerScheduler.applyAnswer(p, false, false, VocabMode.EN_TO_DE_TYPE, 1000, NOW);
        assertThat(p.getBox()).isEqualTo(1);
        assertThat(p.getConsecutiveWrong()).isEqualTo(2);

        WordProgress zero = fresh();
        LeitnerScheduler.applyAnswer(zero, false, false, VocabMode.EN_TO_DE_TYPE, 1000, NOW);
        assertThat(zero.getBox()).as("max(box-2, 1)").isEqualTo(1);
    }

    @Test
    void correctResetsConsecutiveWrong() {
        WordProgress p = fresh();
        LeitnerScheduler.applyAnswer(p, false, false, VocabMode.EN_TO_DE_TYPE, 1000, NOW);
        LeitnerScheduler.applyAnswer(p, true, false, VocabMode.EN_TO_DE_TYPE, 1000, NOW);
        assertThat(p.getConsecutiveWrong()).isZero();
    }

    @Test
    void statusByBoxAndMastery() {
        assertThat(LeitnerScheduler.statusFor(0, java.util.List.of())).isEqualTo(WordStatus.LEARNING);
        assertThat(LeitnerScheduler.statusFor(2, java.util.List.of())).isEqualTo(WordStatus.LEARNING);
        assertThat(LeitnerScheduler.statusFor(3, java.util.List.of())).isEqualTo(WordStatus.REVIEW);
        assertThat(LeitnerScheduler.statusFor(5, java.util.List.of())).isEqualTo(WordStatus.REVIEW);

        WordProgress p = fresh();
        p.setBox(5);
        LeitnerScheduler.applyAnswer(p, false, false, VocabMode.EN_TO_DE_TYPE, 1000, NOW); // box 3
        LeitnerScheduler.applyAnswer(p, true, false, VocabMode.EN_TO_DE_TYPE, 1000, NOW); // 4
        LeitnerScheduler.applyAnswer(p, true, false, VocabMode.EN_TO_DE_TYPE, 1000, NOW); // 5
        LeitnerScheduler.Outcome o = LeitnerScheduler.applyAnswer(p, true, false, VocabMode.EN_TO_DE_TYPE, 1000, NOW); // 6
        assertThat(p.getBox()).isEqualTo(6);
        assertThat(p.getStatus()).as("box 6 and last 3 correct").isEqualTo(WordStatus.MASTERED);
        assertThat(o.promoted()).isTrue();
    }

    @Test
    void box6WithoutThreeCorrectIsReview() {
        WordProgress p = fresh();
        p.setBox(5);
        LeitnerScheduler.applyAnswer(p, true, false, VocabMode.EN_TO_DE_TYPE, 1000, NOW);
        assertThat(p.getBox()).isEqualTo(6);
        assertThat(p.getStatus()).isEqualTo(WordStatus.REVIEW);
    }

    @Test
    void wrongOnMasteredGoesBackToReviewBox4() {
        WordProgress p = fresh();
        p.setBox(3);
        for (int i = 0; i < 3; i++) {
            LeitnerScheduler.applyAnswer(p, true, false, VocabMode.EN_TO_DE_TYPE, 1000, NOW);
        }
        assertThat(p.getStatus()).isEqualTo(WordStatus.MASTERED);
        LeitnerScheduler.applyAnswer(p, false, false, VocabMode.EN_TO_DE_TYPE, 1000, NOW);
        assertThat(p.getBox()).isEqualTo(4);
        assertThat(p.getStatus()).isEqualTo(WordStatus.REVIEW);
    }

    @Test
    void historyKeepsTenNewestFirst() {
        WordProgress p = fresh();
        for (int i = 0; i < 12; i++) {
            LeitnerScheduler.applyAnswer(p, i % 2 == 0, false, VocabMode.EN_TO_DE_TYPE, i, NOW.plusSeconds(i));
        }
        assertThat(p.getHistory()).hasSize(10);
        assertThat(p.getHistory().get(0).at()).isEqualTo(NOW.plusSeconds(11));
        assertThat(p.getTimesSeen()).isEqualTo(12);
        assertThat(p.getTimesCorrect()).isEqualTo(6);
    }
}
