package com.wortweg.content;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.util.List;

/**
 * Content document {@code exercises}. Exactly one of reading/listening/writing is present.
 * Contains answer keys: never serialize this to the browser (use {@code ExercisePublic}).
 */
@Document(collection = "exercises")
public record Exercise(
        @Id String id,
        ExerciseType type,
        Level level,
        String title,
        String topic,
        String instructions,
        int estimatedMinutes,
        List<String> wordIds,
        Reading reading,
        Listening listening,
        Writing writing) {

    public record Reading(String passageDe, String passageEn, List<Question> questions) {
    }

    public record Question(String id, String kind, String prompt, List<String> options, Integer answerIndex,
                           String explanation) {
    }

    public record Listening(String audioText, double speechRate, List<ListeningItem> items) {
    }

    public record ListeningItem(String id, String kind, String prompt, String segmentText,
                                List<String> acceptedAnswers, List<String> options, Integer answerIndex) {
        public boolean isDictation() {
            return "DICTATION".equals(kind);
        }
    }

    public record Writing(String promptEn, List<String> requiredWordIds, int minWords, int maxWords,
                          int minSentences, String modelAnswerDe, List<String> rubricFocus) {
    }
}
