package com.wortweg.exercise;

import com.wortweg.common.GermanText;
import com.wortweg.config.EngineConfig;
import com.wortweg.content.Exercise;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Listening (AUTO) (06 §5): MCQ 1/0; DICTATION word-level Levenshtein similarity against the best accepted
 * answer, floored at 0.9 if umlaut folding alone makes it exact; correct ≥ 0.85; score = round(100 · mean).
 */
public final class ListeningGrader {

    private ListeningGrader() {
    }

    public static GradeResult grade(Exercise.Listening listening, Map<String, Object> responses) {
        Map<String, Object> given = responses == null ? Map.of() : responses;
        List<ItemResult> results = new ArrayList<>();
        double sum = 0;
        for (Exercise.ListeningItem item : listening.items()) {
            Object response = given.get(item.id());
            ItemResult r = item.isDictation() ? gradeDictation(item, response) : gradeChoice(item, response);
            sum += r.score();
            results.add(r);
        }
        int n = listening.items().size();
        int score = n == 0 ? 0 : (int) Math.round(100.0 * sum / n);
        return new GradeResult(score, results);
    }

    static ItemResult gradeDictation(Exercise.ListeningItem item, Object response) {
        String text = response == null ? "" : String.valueOf(response);
        List<String> accepted = item.acceptedAnswers() == null || item.acceptedAnswers().isEmpty()
                ? List.of(item.segmentText() == null ? "" : item.segmentText())
                : item.acceptedAnswers();
        double best = 0;
        for (String a : accepted) {
            best = Math.max(best, dictationScore(text, a));
        }
        best = GradeResult.round2(best);
        boolean correct = best >= EngineConfig.DICTATION_CORRECT_THRESHOLD;
        return new ItemResult(item.id(), correct, best, text, accepted.get(0), null);
    }

    /** max(0, 1 − dist / max(len(expected), 1)) on normalized tokens (umlauts kept); ≥ 0.9 if folding makes it exact. */
    public static double dictationScore(String given, String expected) {
        String g = GermanText.normalize(given);
        String e = GermanText.normalize(expected);
        List<String> gt = GermanText.tokens(g);
        List<String> et = GermanText.tokens(e);
        int dist = GermanText.levenshtein(gt, et);
        double score = Math.max(0, 1 - (double) dist / Math.max(et.size(), 1));
        if (!g.isEmpty() && GermanText.foldUmlauts(g).equals(GermanText.foldUmlauts(e))) {
            score = Math.max(score, EngineConfig.DICTATION_UMLAUT_FLOOR);
        }
        return score;
    }

    static ItemResult gradeChoice(Exercise.ListeningItem item, Object response) {
        Integer choice = toIndex(response, item.options());
        boolean ok = choice != null && item.answerIndex() != null && choice.intValue() == item.answerIndex();
        return new ItemResult(item.id(), ok, ok ? 1.0 : 0.0, ReadingGrader.optionText(item.options(), choice),
                ReadingGrader.optionText(item.options(), item.answerIndex()), null);
    }

    /** Accepts a number, a numeric string, or the option text. */
    static Integer toIndex(Object response, List<String> options) {
        if (response instanceof Number n) {
            return n.intValue();
        }
        if (response instanceof String s && !s.isBlank()) {
            try {
                return Integer.parseInt(s.trim());
            } catch (NumberFormatException ignored) {
                if (options != null) {
                    for (int i = 0; i < options.size(); i++) {
                        if (options.get(i).trim().equalsIgnoreCase(s.trim())) {
                            return i;
                        }
                    }
                }
            }
        }
        return null;
    }
}
