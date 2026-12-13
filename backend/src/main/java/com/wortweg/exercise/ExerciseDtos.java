package com.wortweg.exercise;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.wortweg.content.ExerciseType;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

import java.time.Instant;
import java.util.List;

public final class ExerciseDtos {

    private ExerciseDtos() {
    }

    @Schema(name = "AttemptRequest")
    public record AttemptRequest(@NotNull @Valid Answers answers,
                                 @Schema(nullable = true) Integer lessonDay,
                                 @Schema(nullable = true) @PositiveOrZero Integer durationSec) {
    }

    @Schema(name = "Reveal")
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Reveal(String passageEn, String audioText, String modelAnswerDe) {
    }

    @Schema(name = "AttemptResult")
    public record AttemptResult(
            String attemptId,
            String exerciseId,
            ExerciseType type,
            Instant submittedAt,
            int score,
            boolean passed,
            @Schema(allowableValues = {"AUTO", "RUBRIC", "RUBRIC+AI"}) String graderType,
            @JsonProperty("isBest") boolean isBest,
            List<ItemResult> itemResults,
            Reveal reveal,
            @JsonInclude(JsonInclude.Include.NON_NULL) WritingFeedback writingFeedback,
            int xpEarned) {
    }

    @Schema(name = "ExerciseProgress")
    public record ExerciseProgressView(String exerciseId, int bestScore, int attempts, Instant lastAttemptAt,
                                       boolean passed) {
    }
}
