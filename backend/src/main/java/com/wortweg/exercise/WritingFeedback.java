package com.wortweg.exercise;

import com.fasterxml.jackson.annotation.JsonInclude;
import io.swagger.v3.oas.annotations.media.Schema;

import java.util.List;

/** Writing feedback stored in the attempt and returned in {@code AttemptResult.writingFeedback}. */
@Schema(name = "WritingFeedback")
public record WritingFeedback(
        Rubric rubric,
        @JsonInclude(JsonInclude.Include.NON_NULL) AiFeedback ai,
        @JsonInclude(JsonInclude.Include.NON_NULL) String aiUnavailableReason) {

    @Schema(name = "Rubric")
    public record Rubric(List<Criterion> criteria) {
    }

    @Schema(name = "RubricCriterion")
    public record Criterion(String key, String label, int score, int max, String comment) {
    }

    public static Rubric rubricOf(WritingRubricGrader.Rubric r) {
        return new Rubric(r.criteria().stream()
                .map(c -> new Criterion(c.key(), c.label(), c.score(), c.max(), c.comment()))
                .toList());
    }
}
