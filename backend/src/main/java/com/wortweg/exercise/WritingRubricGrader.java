package com.wortweg.exercise;

import com.wortweg.common.GermanText;
import com.wortweg.config.EngineConfig;
import com.wortweg.content.Exercise;
import com.wortweg.content.Word;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Rule-based writing rubric (06 §5), always runs. 100 points: length 20, required words 30, sentences 15,
 * German-ness 15, capitalised nouns 20. Pure.
 */
public final class WritingRubricGrader {

    public record Criterion(String key, String label, int score, int max, String comment) {
    }

    public record Rubric(List<Criterion> criteria) {
        public int total() {
            return Math.max(0, Math.min(100, criteria.stream().mapToInt(Criterion::score).sum()));
        }
    }

    /**
     * Small English stopword list; deliberately excludes words that are also German
     * (in, an, am, so, also, will, was, her, see, name, all...).
     */
    static final Set<String> ENGLISH_STOPWORDS = Set.of(
            "the", "and", "is", "i", "you", "are", "were", "it", "its", "this", "that", "these", "those",
            "with", "for", "of", "to", "my", "your", "he", "she", "we", "they", "have", "has", "had", "not", "but",
            "or", "a", "on", "at", "be", "been", "does", "did", "what", "where", "when", "why", "how", "who",
            "there", "here", "very", "from", "by", "me", "him", "our", "their", "them", "can", "would",
            "should", "could", "about", "because", "like", "just", "too", "yes", "hello", "thanks", "please",
            "good", "day", "today", "tomorrow", "yesterday", "work", "friend", "friends", "if",
            "then", "than", "some", "any", "one", "two", "three", "really", "think", "want", "go", "going",
            "get", "got", "make", "take", "know", "said", "say", "time", "people", "house", "home");

    /** Patterns that don't occur in normal German words. */
    private static final List<Pattern> ENGLISH_PATTERNS = List.of(
            Pattern.compile("^wh"),
            Pattern.compile("ough"),
            Pattern.compile("'(t|re|ve|ll|m|d)$"),
            Pattern.compile("^th(e|is|at|ey|em|ere|ose|ese|ink|ing|ings)$"));

    private static final Pattern SENTENCE_SPLIT = Pattern.compile("[.!?]+");
    private static final Pattern RAW_TOKEN_TRIM = Pattern.compile("^[^\\p{L}\\p{N}']+|[^\\p{L}\\p{N}']+$");

    private WritingRubricGrader() {
    }

    /**
     * @param requiredWords the exercise's {@code requiredWordIds} resolved to words
     * @param exerciseWords the exercise's {@code wordIds} resolved to words (nouns among them are checked for capitals)
     */
    public static Rubric grade(Exercise.Writing w, String text, List<Word> requiredWords, List<Word> exerciseWords) {
        String raw = text == null ? "" : text;
        List<String> rawTokens = rawTokens(raw);
        int wordCount = rawTokens.size();
        List<Criterion> criteria = new ArrayList<>();
        criteria.add(length(w, wordCount));
        criteria.add(required(raw, requiredWords));
        criteria.add(sentences(w, raw, wordCount));
        criteria.add(germanness(rawTokens));
        criteria.add(capitals(raw, wordCount, requiredWords, exerciseWords));
        return new Rubric(criteria);
    }

    static List<String> rawTokens(String raw) {
        List<String> out = new ArrayList<>();
        for (String t : raw.trim().split("\\s+")) {
            String s = RAW_TOKEN_TRIM.matcher(t).replaceAll("");
            if (!s.isEmpty()) {
                out.add(s);
            }
        }
        return out;
    }

    static Criterion length(Exercise.Writing w, int words) {
        int max = EngineConfig.RUBRIC_LENGTH_MAX;
        int score;
        String comment;
        if (words >= w.minWords() && words <= w.maxWords()) {
            score = max;
            comment = words + " words: within " + w.minWords() + "–" + w.maxWords() + ".";
        } else if (words < w.minWords()) {
            score = (int) Math.round(max * ((double) words / Math.max(1, w.minWords())));
            comment = words + " words: too short (aim for " + w.minWords() + "–" + w.maxWords() + ").";
        } else {
            score = EngineConfig.RUBRIC_LENGTH_TOO_LONG;
            comment = words + " words: too long (aim for " + w.minWords() + "–" + w.maxWords() + ").";
        }
        return new Criterion("length", "Length", score, max, comment);
    }

    static Criterion required(String raw, List<Word> requiredWords) {
        int max = EngineConfig.RUBRIC_REQUIRED_MAX;
        if (requiredWords.isEmpty()) {
            return new Criterion("requiredWords", "Required words", max, max, "No required words.");
        }
        String haystack = " " + GermanText.foldUmlauts(GermanText.normalize(raw)) + " ";
        List<String> missing = new ArrayList<>();
        int found = 0;
        for (Word word : requiredWords) {
            if (appears(haystack, word)) {
                found++;
            } else {
                missing.add(word.lemma());
            }
        }
        int score = (int) Math.round(max * ((double) found / requiredWords.size()));
        String comment = found + " of " + requiredWords.size() + " required words used."
                + (missing.isEmpty() ? "" : " Missing: " + String.join(", ", missing) + ".");
        return new Criterion("requiredWords", "Required words", score, max, comment);
    }

    /** A word counts as found if any of its forms or its lemma appears (case-insensitive, umlaut-folded). */
    static boolean appears(String paddedFoldedText, Word word) {
        List<String> candidates = new ArrayList<>(word.formsOrEmpty());
        candidates.add(word.lemma());
        for (String c : candidates) {
            String needle = GermanText.foldUmlauts(GermanText.normalize(c));
            if (!needle.isEmpty() && paddedFoldedText.contains(" " + needle + " ")) {
                return true;
            }
        }
        return false;
    }

    static Criterion sentences(Exercise.Writing w, String raw, int wordCount) {
        int max = EngineConfig.RUBRIC_SENTENCES_MAX;
        long count = wordCount == 0 ? 0 : Arrays.stream(SENTENCE_SPLIT.split(raw))
                .filter(s -> s.chars().anyMatch(Character::isLetter))
                .count();
        int min = Math.max(1, w.minSentences());
        int score = count >= min ? max : (int) Math.round(max * ((double) count / min));
        return new Criterion("sentences", "Sentences", score, max,
                count + " sentence" + (count == 1 ? "" : "s") + " (at least " + min + " expected).");
    }

    static Criterion germanness(List<String> rawTokens) {
        int max = EngineConfig.RUBRIC_GERMAN_MAX;
        if (rawTokens.isEmpty()) {
            return new Criterion("german", "German", 0, max, "No text.");
        }
        int german = 0;
        List<String> flagged = new ArrayList<>();
        for (String t : rawTokens) {
            String lower = t.toLowerCase(Locale.ROOT).replace('’', '\'');
            boolean english = ENGLISH_STOPWORDS.contains(lower)
                    || ENGLISH_PATTERNS.stream().anyMatch(p -> p.matcher(lower).find());
            if (english) {
                if (flagged.size() < 5 && !flagged.contains(lower)) {
                    flagged.add(lower);
                }
            } else {
                german++;
            }
        }
        double share = (double) german / rawTokens.size();
        double full = EngineConfig.RUBRIC_GERMAN_FULL;
        double zero = EngineConfig.RUBRIC_GERMAN_ZERO;
        int score;
        if (share >= full) {
            score = max;
        } else if (share <= zero) {
            score = 0;
        } else {
            score = (int) Math.round(max * (share - zero) / (full - zero));
        }
        String comment = flagged.isEmpty() ? "Written in German."
                : "Some English words: " + String.join(", ", flagged) + ".";
        return new Criterion("german", "German", score, max, comment);
    }

    /** Of the required words/nouns that appear, the share written with a capital letter. */
    static Criterion capitals(String raw, int wordCount, List<Word> requiredWords, List<Word> exerciseWords) {
        int max = EngineConfig.RUBRIC_CAPITALS_MAX;
        if (wordCount == 0) {
            return new Criterion("capitalisation", "Capitalised nouns", 0, max, "No text.");
        }
        Map<String, Word> nouns = new LinkedHashMap<>();
        for (Word word : requiredWords) {
            if (word.isNoun()) {
                nouns.putIfAbsent(word.id(), word);
            }
        }
        for (Word word : exerciseWords) {
            if (word.isNoun()) {
                nouns.putIfAbsent(word.id(), word);
            }
        }
        List<String> tokens = rawTokens(raw);
        int appearing = 0;
        int capitalised = 0;
        List<String> lower = new ArrayList<>();
        for (Word noun : nouns.values()) {
            Set<String> forms = new java.util.HashSet<>();
            forms.add(GermanText.foldUmlauts(noun.lemma().toLowerCase(Locale.GERMAN)));
            noun.formsOrEmpty().forEach(f -> forms.add(GermanText.foldUmlauts(f.toLowerCase(Locale.GERMAN))));
            boolean seen = false;
            boolean cap = false;
            for (String t : tokens) {
                if (forms.contains(GermanText.foldUmlauts(t.toLowerCase(Locale.GERMAN)))) {
                    seen = true;
                    if (Character.isUpperCase(t.codePointAt(0))) {
                        cap = true;
                    }
                }
            }
            if (seen) {
                appearing++;
                if (cap) {
                    capitalised++;
                } else if (lower.size() < 5) {
                    lower.add(noun.lemma());
                }
            }
        }
        if (appearing == 0) {
            return new Criterion("capitalisation", "Capitalised nouns", max, max, "No listed nouns to check.");
        }
        int score = (int) Math.round(max * ((double) capitalised / appearing));
        String comment = capitalised + " of " + appearing + " nouns capitalised."
                + (lower.isEmpty() ? "" : " Write with a capital: " + String.join(", ", lower) + ".");
        return new Criterion("capitalisation", "Capitalised nouns", score, max, comment);
    }
}
