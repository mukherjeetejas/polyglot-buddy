package com.wortweg.support;

import com.wortweg.content.Level;
import com.wortweg.content.Word;
import com.wortweg.vocab.LeitnerScheduler;
import com.wortweg.vocab.VocabMode;
import com.wortweg.vocab.WordProgress;

import java.time.Instant;
import java.util.List;

/** Test factories for words and progress. */
public final class Words {

    private Words() {
    }

    public static Word noun(String id, String article, String lemma, String translation) {
        return new Word(id, Level.EASY, "home", lemma, article, "NOUN", "die " + lemma + "n",
                List.of(lemma, lemma + "n"), translation, List.of(), "/x/", "hint", "Ex.", "Ex.", 1);
    }

    public static Word word(String id, String lemma, String pos, String translation, List<String> alt) {
        return new Word(id, Level.EASY, "basics", lemma, null, pos, null, List.of(lemma), translation, alt,
                "/x/", "hint", "Ex.", "Ex.", 1);
    }

    public static Word word(String id, Level level, String theme, String pos, String translation) {
        return new Word(id, level, theme, "lemma-" + id, "NOUN".equals(pos) ? "das" : null, pos, null,
                List.of("lemma-" + id), translation, List.of(), "/x/", "hint", "Ex.", "Ex.", 1);
    }

    public static WordProgress progress(String userId, String wordId, Instant introducedAt) {
        WordProgress p = new WordProgress(userId, wordId);
        LeitnerScheduler.introduce(p, introducedAt);
        return p;
    }

    /** Applies answers oldest → newest. */
    public static WordProgress answered(WordProgress p, Instant at, boolean... correct) {
        Instant t = at;
        for (boolean c : correct) {
            LeitnerScheduler.applyAnswer(p, c, false, VocabMode.EN_TO_DE_TYPE, 1000, t);
            t = t.plusSeconds(60);
        }
        return p;
    }
}
