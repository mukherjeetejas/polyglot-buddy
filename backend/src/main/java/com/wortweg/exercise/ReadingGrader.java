package com.wortweg.exercise;

import com.wortweg.content.Exercise;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** Reading (AUTO): score = round(100 · correct / total) (06 §5). Pure. */
public final class ReadingGrader {

    private ReadingGrader() {
    }

    public static GradeResult grade(Exercise.Reading reading, Map<String, Integer> choices) {
        Map<String, Integer> given = choices == null ? Map.of() : choices;
        List<ItemResult> results = new ArrayList<>();
        int correct = 0;
        for (Exercise.Question q : reading.questions()) {
            Integer choice = given.get(q.id());
            boolean ok = choice != null && q.answerIndex() != null && choice.intValue() == q.answerIndex();
            if (ok) {
                correct++;
            }
            results.add(new ItemResult(q.id(), ok, ok ? 1.0 : 0.0, optionText(q.options(), choice),
                    optionText(q.options(), q.answerIndex()), q.explanation()));
        }
        int total = reading.questions().size();
        int score = total == 0 ? 0 : (int) Math.round(100.0 * correct / total);
        return new GradeResult(score, results);
    }

    static String optionText(List<String> options, Integer index) {
        if (index == null || options == null || index < 0 || index >= options.size()) {
            return "";
        }
        return options.get(index);
    }
}
