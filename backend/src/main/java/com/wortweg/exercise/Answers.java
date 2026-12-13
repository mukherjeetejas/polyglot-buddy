package com.wortweg.exercise;

import com.fasterxml.jackson.annotation.JsonSubTypes;
import com.fasterxml.jackson.annotation.JsonTypeInfo;
import io.swagger.v3.oas.annotations.media.DiscriminatorMapping;
import io.swagger.v3.oas.annotations.media.Schema;

import java.util.Map;

/** Submitted answers, discriminated by {@code kind} (04-api-contract.md, "Exercises"). */
@JsonTypeInfo(use = JsonTypeInfo.Id.NAME, include = JsonTypeInfo.As.PROPERTY, property = "kind")
@JsonSubTypes({
        @JsonSubTypes.Type(value = Answers.Reading.class, name = "READING"),
        @JsonSubTypes.Type(value = Answers.Listening.class, name = "LISTENING"),
        @JsonSubTypes.Type(value = Answers.Writing.class, name = "WRITING")})
@Schema(name = "Answers", discriminatorProperty = "kind",
        oneOf = {Answers.Reading.class, Answers.Listening.class, Answers.Writing.class},
        discriminatorMapping = {
                @DiscriminatorMapping(value = "READING", schema = Answers.Reading.class),
                @DiscriminatorMapping(value = "LISTENING", schema = Answers.Listening.class),
                @DiscriminatorMapping(value = "WRITING", schema = Answers.Writing.class)})
public sealed interface Answers permits Answers.Reading, Answers.Listening, Answers.Writing {

    @Schema(name = "ReadingAnswers")
    record Reading(@Schema(description = "questionId → chosen option index") Map<String, Integer> choices)
            implements Answers {
    }

    @Schema(name = "ListeningAnswers")
    record Listening(@Schema(description = "itemId → typed text (DICTATION) or option index (MCQ)")
                     Map<String, Object> responses) implements Answers {
    }

    @Schema(name = "WritingAnswers")
    record Writing(String text) implements Answers {
    }
}
