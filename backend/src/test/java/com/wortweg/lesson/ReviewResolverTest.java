package com.wortweg.lesson;

import com.wortweg.support.Words;
import com.wortweg.vocab.WordProgress;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/** 06 §8: REVIEW resolution, warm-up selection and the lesson score. */
class ReviewResolverTest {

    private static final Instant NOW = Instant.parse("2026-12-14T10:00:00Z");

    @Test
    void weakestWordsFirstThenLowestBox() {
        List<WordProgress> all = new ArrayList<>();
        WordProgress veryWeak = Words.answered(Words.progress("u", "w-a", NOW), NOW, false, false, false);
        WordProgress weak = Words.answered(Words.progress("u", "w-b", NOW), NOW, true, false, false);
        WordProgress strongLow = Words.answered(Words.progress("u", "w-c", NOW), NOW, true);
        WordProgress strongHigh = Words.answered(Words.progress("u", "w-d", NOW), NOW, true, true, true, true);
        all.addAll(List.of(strongHigh, strongLow, weak, veryWeak));
        assertThat(ReviewResolver.weakestWords(all, 3)).containsExactly("w-a", "w-b", "w-c");
        assertThat(ReviewResolver.weakestWords(all, 25)).hasSize(4);
    }

    @Test
    void lowestBestScoresTiesOldestThenFillWithUnattemptedHard() {
        List<ReviewResolver.AttemptInfo> attempts = List.of(
                new ReviewResolver.AttemptInfo("rd-easy-01", 40, NOW.minus(Duration.ofDays(1))),
                new ReviewResolver.AttemptInfo("rd-easy-01", 90, NOW), // best 90
                new ReviewResolver.AttemptInfo("ls-easy-02", 50, NOW.minus(Duration.ofDays(2))),
                new ReviewResolver.AttemptInfo("wr-easy-03", 50, NOW.minus(Duration.ofDays(5))),
                new ReviewResolver.AttemptInfo("rd-medium-04", 70, NOW));
        assertThat(ReviewResolver.lowestExercises(attempts, List.of("rd-hard-01"), 2, List.of()))
                .containsExactly("wr-easy-03", "ls-easy-02");

        List<ReviewResolver.AttemptInfo> one = List.of(new ReviewResolver.AttemptInfo("rd-easy-01", 80, NOW));
        assertThat(ReviewResolver.lowestExercises(one, List.of("rd-hard-20", "rd-hard-02", "rd-hard-01"), 3,
                List.of("rd-hard-01")))
                .as("fill ascending, final-test exercises last")
                .containsExactly("rd-easy-01", "rd-hard-02", "rd-hard-20");
        assertThat(ReviewResolver.lowestExercises(List.of(), List.of("ls-hard-01", "rd-hard-01"), 2, List.of()))
                .containsExactly("ls-hard-01", "rd-hard-01");
    }

    @Test
    void warmupWeakThenDueExcludingNewWordsMax12() {
        List<WordProgress> all = new ArrayList<>();
        for (int i = 0; i < 20; i++) {
            WordProgress p = Words.progress("u", "w-" + i, NOW.minus(Duration.ofDays(5)));
            p.setDueAt(NOW.minus(Duration.ofMinutes(i)));
            all.add(p);
        }
        WordProgress weak = Words.answered(Words.progress("u", "w-weak", NOW), NOW.minus(Duration.ofDays(1)), false, false);
        weak.setDueAt(NOW.plus(Duration.ofDays(1)));
        all.add(weak);
        WordProgress notDue = Words.progress("u", "w-later", NOW);
        notDue.setDueAt(NOW.plus(Duration.ofDays(2)));
        all.add(notDue);

        List<String> w = ReviewResolver.warmupWords(all, List.of("w-19"), NOW, 12);
        assertThat(w).hasSize(12);
        assertThat(w.get(0)).isEqualTo("w-weak");
        assertThat(w.get(1)).as("oldest due first").isEqualTo("w-18");
        assertThat(w).doesNotContain("w-19", "w-later");
    }

    @Test
    void lessonScoreIsMeanOfQuizAndExerciseScores() {
        LessonProgress p = new LessonProgress();
        p.setExerciseIds(List.of("a", "b"));
        p.getExerciseScores().put("a", 90);
        p.getExerciseScores().put("b", 60);
        p.setQuizAnswers(4);
        p.setQuizValue(3); // 75 %
        assertThat(LessonService.lessonScore(p)).isEqualTo(75);
        p.setQuizAnswers(0);
        assertThat(LessonService.lessonScore(p)).isEqualTo(75);
        p.setExerciseIds(List.of());
        assertThat(LessonService.lessonScore(p)).isEqualTo(100);
    }
}
