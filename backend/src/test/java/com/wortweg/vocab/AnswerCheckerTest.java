package com.wortweg.vocab;

import com.wortweg.content.Word;
import com.wortweg.support.Words;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/** 06 §4: answer checking. */
class AnswerCheckerTest {

    private final Word kueche = Words.noun("w1", "die", "Küche", "kitchen");
    private final Word strasse = Words.noun("w2", "die", "Straße", "street");
    private final Word gehen = Words.word("w3", "gehen", "VERB", "to go", List.of("to walk"));
    private final Word schoen = Words.word("w4", "schön", "ADJECTIVE", "beautiful", List.of("nice", "pretty"));
    private final Word ja = Words.word("w5", "ja", "OTHER", "yes", List.of());

    @Test
    void exactNormalizedMatchIsCorrect() {
        var r = AnswerChecker.check(kueche, VocabMode.EN_TO_DE_TYPE, "  Die   KÜCHE! ");
        assertThat(r.correct()).isTrue();
        assertThat(r.almost()).isFalse();
        assertThat(r.expected()).isEqualTo("die Küche");
        assertThat(r.xp()).isEqualTo(2);
    }

    @Test
    void umlautFoldingIsAlmost() {
        var r = AnswerChecker.check(kueche, VocabMode.EN_TO_DE_TYPE, "die Kueche");
        assertThat(r.correct()).isTrue();
        assertThat(r.almost()).isTrue();
        assertThat(r.note()).isEqualTo("Use ä/ö/ü/ß");
        assertThat(r.xp()).isEqualTo(1);

        var s = AnswerChecker.check(strasse, VocabMode.LISTEN_TYPE, "die strasse");
        assertThat(s.almost()).isTrue();
        assertThat(s.note()).isEqualTo("Use ä/ö/ü/ß");

        var o = AnswerChecker.check(schoen, VocabMode.EN_TO_DE_TYPE, "schoen");
        assertThat(o.almost()).isTrue();
    }

    @Test
    void nounWithoutArticleIsWrongWithNote() {
        var r = AnswerChecker.check(kueche, VocabMode.EN_TO_DE_TYPE, "Küche");
        assertThat(r.correct()).isFalse();
        assertThat(r.note()).isEqualTo("Article: die");
        assertThat(r.xp()).isZero();
    }

    @Test
    void nounWithWrongArticleIsWrongWithNote() {
        var r = AnswerChecker.check(kueche, VocabMode.EN_TO_DE_TYPE, "der Küche");
        assertThat(r.correct()).isFalse();
        assertThat(r.note()).isEqualTo("Article: die");
    }

    @Test
    void levenshteinOneOnLongTargetIsAlmost() {
        var r = AnswerChecker.check(gehen, VocabMode.EN_TO_DE_TYPE, "gehn");
        assertThat(r.correct()).isTrue();
        assertThat(r.almost()).isTrue();
        assertThat(r.note()).isEqualTo("Watch the spelling");

        var k = AnswerChecker.check(kueche, VocabMode.EN_TO_DE_TYPE, "die Kuche");
        assertThat(k.almost()).as("dropped umlaut is distance 1").isTrue();
    }

    @Test
    void levenshteinNotAppliedOnShortTargets() {
        var r = AnswerChecker.check(ja, VocabMode.EN_TO_DE_TYPE, "jo");
        assertThat(r.correct()).isFalse();
    }

    @Test
    void distanceTwoIsWrong() {
        assertThat(AnswerChecker.check(gehen, VocabMode.EN_TO_DE_TYPE, "gihn").correct()).isFalse();
    }

    @Test
    void choiceIsExactOptionMatchAndAcceptsAltTranslations() {
        assertThat(AnswerChecker.check(gehen, VocabMode.DE_TO_EN_CHOICE, "to go").correct()).isTrue();
        assertThat(AnswerChecker.check(gehen, VocabMode.DE_TO_EN_CHOICE, "to walk").correct()).isTrue();
        assertThat(AnswerChecker.check(gehen, VocabMode.DE_TO_EN_CHOICE, "to come").correct()).isFalse();
        assertThat(AnswerChecker.check(gehen, VocabMode.DE_TO_EN_CHOICE, "to go").expected()).isEqualTo("to go");
    }

    @Test
    void articleMode() {
        assertThat(AnswerChecker.check(kueche, VocabMode.ARTICLE, "die").correct()).isTrue();
        var wrong = AnswerChecker.check(kueche, VocabMode.ARTICLE, "das");
        assertThat(wrong.correct()).isFalse();
        assertThat(wrong.expected()).isEqualTo("die");
    }

    @Test
    void emptyAnswerIsWrong() {
        assertThat(AnswerChecker.check(gehen, VocabMode.EN_TO_DE_TYPE, "").correct()).isFalse();
        assertThat(AnswerChecker.check(gehen, VocabMode.EN_TO_DE_TYPE, null).correct()).isFalse();
    }
}
