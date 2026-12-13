package com.wortweg.content;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.util.List;

/** Content document {@code lessons} (one per track day). */
@Document(collection = "lessons")
public record Lesson(
        @Id String id,
        int day,
        Level level,
        LessonKind kind,
        String title,
        String theme,
        List<String> objectives,
        List<String> newWordIds,
        List<String> exerciseIds,
        GrammarNote grammarNote,
        String culturalTip,
        ReviewRule review) {

    public record GrammarNote(String title, String bodyMarkdown, List<Example> examples) {
    }

    public record Example(String de, String en) {
    }

    public record ReviewRule(int weakWords, int retakeLowestExercises) {
    }

    public List<String> newWordIdsOrEmpty() {
        return newWordIds == null ? List.of() : newWordIds;
    }

    public List<String> exerciseIdsOrEmpty() {
        return exerciseIds == null ? List.of() : exerciseIds;
    }
}
