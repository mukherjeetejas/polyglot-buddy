package com.wortweg.support;

import com.wortweg.content.Exercise;

import java.util.LinkedHashMap;
import java.util.Map;

/** Builds attempt request bodies from the answer keys (tests only). */
public final class Answers {

    private Answers() {
    }

    public static Map<String, Object> correct(Exercise e, Integer lessonDay) {
        Map<String, Object> answers = new LinkedHashMap<>();
        switch (e.type()) {
            case READING -> {
                answers.put("kind", "READING");
                Map<String, Integer> choices = new LinkedHashMap<>();
                e.reading().questions().forEach(q -> choices.put(q.id(), q.answerIndex()));
                answers.put("choices", choices);
            }
            case LISTENING -> {
                answers.put("kind", "LISTENING");
                Map<String, Object> responses = new LinkedHashMap<>();
                e.listening().items().forEach(i -> responses.put(i.id(),
                        i.isDictation() ? i.acceptedAnswers().get(0) : i.answerIndex()));
                answers.put("responses", responses);
            }
            case WRITING -> {
                answers.put("kind", "WRITING");
                answers.put("text", e.writing().modelAnswerDe());
            }
        }
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("answers", answers);
        if (lessonDay != null) {
            body.put("lessonDay", lessonDay);
        }
        return body;
    }

    /** All wrong for reading (picks an index that isn't the answer). */
    public static Map<String, Object> wrongReading(Exercise e) {
        Map<String, Integer> choices = new LinkedHashMap<>();
        e.reading().questions().forEach(q -> choices.put(q.id(), q.answerIndex() == 0 ? 1 : 0));
        return Map.of("answers", Map.of("kind", "READING", "choices", choices));
    }
}
