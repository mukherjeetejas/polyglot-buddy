package com.wortweg.vocab;

import com.wortweg.common.GermanText;
import com.wortweg.config.EngineConfig;
import com.wortweg.content.Word;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;

/** Vocabulary answer checking (06 §4). Pure: the client never decides correctness. */
public final class AnswerChecker {

    public static final String NOTE_UMLAUT = "Use ä/ö/ü/ß";
    public static final String NOTE_SPELLING = "Watch the spelling";
    private static final Set<String> ARTICLES = Set.of("der", "die", "das");

    public record Result(boolean correct, boolean almost, String expected, String note) {
        static Result correct(String expected) {
            return new Result(true, false, expected, null);
        }

        static Result almost(String expected, String note) {
            return new Result(true, true, expected, note);
        }

        static Result wrong(String expected, String note) {
            return new Result(false, false, expected, note);
        }

        public int xp() {
            return !correct ? 0 : almost ? EngineConfig.XP_ALMOST : EngineConfig.XP_CORRECT;
        }
    }

    private AnswerChecker() {
    }

    public static Result check(Word word, VocabMode mode, String answer) {
        String given = GermanText.normalize(answer);
        return switch (mode) {
            case DE_TO_EN_CHOICE -> checkEnglish(word, given);
            case ARTICLE -> word.isNoun() ? checkArticle(word, given) : checkGerman(word, given);
            case EN_TO_DE_TYPE, LISTEN_TYPE -> checkGerman(word, given);
        };
    }

    /** Exact option match against the translation (alt translations also accepted). */
    private static Result checkEnglish(Word word, String given) {
        List<String> accepted = new ArrayList<>();
        accepted.add(word.translation());
        accepted.addAll(word.altTranslationsOrEmpty());
        boolean ok = !given.isEmpty() && accepted.stream().map(GermanText::normalize).anyMatch(given::equals);
        return ok ? Result.correct(word.translation()) : Result.wrong(word.translation(), null);
    }

    private static Result checkArticle(Word word, String given) {
        return given.equals(word.article()) ? Result.correct(word.article())
                : Result.wrong(word.article(), "Article: " + word.article());
    }

    /** Target = "article lemma" for nouns, else lemma. */
    private static Result checkGerman(Word word, String given) {
        String expected = word.germanTarget();
        String target = GermanText.normalize(expected);
        if (given.isEmpty()) {
            return Result.wrong(expected, word.isNoun() ? "Article: " + word.article() : null);
        }
        if (given.equals(target)) {
            return Result.correct(expected);
        }
        if (word.isNoun()) {
            int space = given.indexOf(' ');
            String first = space < 0 ? given : given.substring(0, space);
            if (!ARTICLES.contains(first) || !first.equals(word.article())) {
                return Result.wrong(expected, "Article: " + word.article());
            }
        }
        if (GermanText.foldUmlauts(given).equals(GermanText.foldUmlauts(target))) {
            return Result.almost(expected, NOTE_UMLAUT);
        }
        if (target.length() >= EngineConfig.LEVENSHTEIN_MIN_TARGET_LENGTH
                && GermanText.levenshtein(given, target) == 1) {
            return Result.almost(expected, NOTE_SPELLING);
        }
        return Result.wrong(expected, null);
    }
}
