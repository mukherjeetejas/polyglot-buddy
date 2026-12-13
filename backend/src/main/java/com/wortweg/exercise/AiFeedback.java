package com.wortweg.exercise;

import com.fasterxml.jackson.annotation.JsonIgnore;
import io.swagger.v3.oas.annotations.Hidden;
import io.swagger.v3.oas.annotations.media.Schema;

import java.util.List;

/** AI writing feedback, stored in the attempt. {@code scoreAdjustment} is stored but not part of the API shape. */
@Schema(name = "AiFeedback")
public record AiFeedback(String correctedText, String summary, List<Issue> issues,
                         @JsonIgnore @Hidden int scoreAdjustment) {

    @Schema(name = "AiIssue")
    public record Issue(String original, String correction, String explanation,
                        @Schema(allowableValues = {"GRAMMAR", "SPELLING", "WORD_CHOICE", "WORD_ORDER", "STYLE"})
                        String category) {
    }
}
