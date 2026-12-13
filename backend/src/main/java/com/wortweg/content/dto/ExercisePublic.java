package com.wortweg.content.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.wortweg.content.Exercise;
import com.wortweg.content.ExerciseType;
import com.wortweg.content.Level;
import com.wortweg.content.Word;
import io.swagger.v3.oas.annotations.media.Schema;

import java.util.List;
import java.util.Map;
import java.util.Objects;

/**
 * Public exercise view: answer keys removed ({@code answerIndex}, {@code acceptedAnswers},
 * {@code explanation}, {@code passageEn}, {@code modelAnswerDe}). Exactly one payload is present.
 */
@Schema(name = "ExercisePublic")
public record ExercisePublic(
        String id,
        ExerciseType type,
        Level level,
        String title,
        String topic,
        String instructions,
        int estimatedMinutes,
        List<String> wordIds,
        @JsonInclude(JsonInclude.Include.NON_NULL) ReadingPublic reading,
        @JsonInclude(JsonInclude.Include.NON_NULL) ListeningPublic listening,
        @JsonInclude(JsonInclude.Include.NON_NULL) WritingPublic writing) {

    @Schema(name = "ReadingPublic")
    public record ReadingPublic(String passageDe, List<QuestionPublic> questions) {
    }

    @Schema(name = "QuestionPublic")
    public record QuestionPublic(String id, @Schema(allowableValues = {"MCQ", "TRUE_FALSE"}) String kind,
                                 String prompt, List<String> options) {
    }

    @Schema(name = "ListeningPublic")
    public record ListeningPublic(String audioText, double speechRate, List<ListeningItemPublic> items) {
    }

    @Schema(name = "ListeningItemPublic")
    public record ListeningItemPublic(String id, @Schema(allowableValues = {"DICTATION", "MCQ"}) String kind,
                                      String prompt,
                                      @JsonInclude(JsonInclude.Include.NON_NULL) String segmentText,
                                      @JsonInclude(JsonInclude.Include.NON_NULL) List<String> options) {
    }

    @Schema(name = "WritingPublic")
    public record WritingPublic(String promptEn, List<RequiredWord> requiredWords, int minWords, int maxWords,
                                int minSentences, List<String> rubricFocus) {
    }

    @Schema(name = "RequiredWord")
    public record RequiredWord(String id, String lemma, String translation) {
    }

    public static ExercisePublic of(Exercise e, Map<String, Word> wordsById) {
        ReadingPublic reading = null;
        ListeningPublic listening = null;
        WritingPublic writing = null;
        if (e.reading() != null) {
            reading = new ReadingPublic(e.reading().passageDe(), e.reading().questions().stream()
                    .map(q -> new QuestionPublic(q.id(), q.kind(), q.prompt(), q.options()))
                    .toList());
        }
        if (e.listening() != null) {
            listening = new ListeningPublic(e.listening().audioText(), e.listening().speechRate(),
                    e.listening().items().stream()
                            .map(i -> new ListeningItemPublic(i.id(), i.kind(), i.prompt(), i.segmentText(),
                                    i.isDictation() ? null : i.options()))
                            .toList());
        }
        if (e.writing() != null) {
            List<RequiredWord> required = e.writing().requiredWordIds().stream()
                    .map(wordsById::get)
                    .filter(Objects::nonNull)
                    .map(w -> new RequiredWord(w.id(), w.lemma(), w.translation()))
                    .toList();
            writing = new WritingPublic(e.writing().promptEn(), required, e.writing().minWords(),
                    e.writing().maxWords(), e.writing().minSentences(), e.writing().rubricFocus());
        }
        return new ExercisePublic(e.id(), e.type(), e.level(), e.title(), e.topic(), e.instructions(),
                e.estimatedMinutes(), e.wordIds(), reading, listening, writing);
    }
}
