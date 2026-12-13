package com.wortweg.seed;

import com.wortweg.content.Exercise;
import com.wortweg.content.Lesson;
import com.wortweg.content.Word;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Structural checks before content is written (the full schema validation is {@code content/validate.mjs}).
 * Fails fast with a readable list of problems.
 */
final class SeedValidator {

    private SeedValidator() {
    }

    static void validate(Map<String, Integer> expectedCounts, List<Word> words, List<Exercise> exercises,
                         List<Lesson> lessons) {
        List<String> errors = new ArrayList<>();
        Set<String> wordIds = ids(words.stream().map(Word::id).toList(), "word", errors);
        Set<String> exerciseIds = ids(exercises.stream().map(Exercise::id).toList(), "exercise", errors);
        ids(lessons.stream().map(Lesson::id).toList(), "lesson", errors);

        Set<Integer> days = new HashSet<>();
        for (Lesson l : lessons) {
            if (!days.add(l.day())) {
                errors.add("duplicate lesson day " + l.day());
            }
            if (l.kind() == null || l.level() == null) {
                errors.add(l.id() + ": missing kind or level");
            }
            l.newWordIdsOrEmpty().stream().filter(id -> !wordIds.contains(id))
                    .forEach(id -> errors.add(l.id() + ": unknown word " + id));
            l.exerciseIdsOrEmpty().stream().filter(id -> !exerciseIds.contains(id))
                    .forEach(id -> errors.add(l.id() + ": unknown exercise " + id));
        }
        for (Word w : words) {
            if (w.level() == null || w.lemma() == null || w.translation() == null) {
                errors.add(w.id() + ": missing level, lemma or translation");
            }
        }
        for (Exercise e : exercises) {
            if (e.type() == null || e.level() == null) {
                errors.add(e.id() + ": missing type or level");
                continue;
            }
            int payloads = (e.reading() != null ? 1 : 0) + (e.listening() != null ? 1 : 0) + (e.writing() != null ? 1 : 0);
            boolean ok = payloads == 1 && switch (e.type()) {
                case READING -> e.reading() != null && e.reading().questions() != null && !e.reading().questions().isEmpty();
                case LISTENING -> e.listening() != null && e.listening().items() != null && !e.listening().items().isEmpty();
                case WRITING -> e.writing() != null;
            };
            if (!ok) {
                errors.add(e.id() + ": payload does not match type " + e.type());
            }
            if (e.writing() != null && e.writing().requiredWordIds() != null) {
                e.writing().requiredWordIds().stream().filter(id -> !wordIds.contains(id))
                        .forEach(id -> errors.add(e.id() + ": unknown required word " + id));
            }
        }
        if (expectedCounts != null) {
            check(expectedCounts, "words", words.size(), errors);
            check(expectedCounts, "exercises", exercises.size(), errors);
            check(expectedCounts, "lessons", lessons.size(), errors);
        }
        if (!errors.isEmpty()) {
            String shown = errors.stream().limit(20).collect(Collectors.joining("\n  - ", "\n  - ", ""));
            throw new IllegalStateException("Content seed validation failed (" + errors.size() + " problems). "
                    + "Run `node content/validate.mjs`." + shown);
        }
    }

    private static void check(Map<String, Integer> expected, String key, int actual, List<String> errors) {
        Integer want = expected.get(key);
        if (want != null && want != actual) {
            errors.add("manifest counts." + key + " = " + want + " but files contain " + actual);
        }
    }

    private static Set<String> ids(List<String> ids, String kind, List<String> errors) {
        Set<String> seen = new HashSet<>();
        for (String id : ids) {
            if (id == null || id.isBlank()) {
                errors.add(kind + " without id");
            } else if (!seen.add(id)) {
                errors.add("duplicate " + kind + " id " + id);
            }
        }
        return seen;
    }
}
