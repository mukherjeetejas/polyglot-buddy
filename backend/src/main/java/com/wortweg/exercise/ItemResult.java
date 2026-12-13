package com.wortweg.exercise;

import com.fasterxml.jackson.annotation.JsonInclude;
import io.swagger.v3.oas.annotations.media.Schema;

/** Per-question/item grading result. Stored in the attempt and returned in {@code AttemptResult.itemResults}. */
@Schema(name = "ItemResult")
public record ItemResult(String id, boolean correct, double score, String given, String expected,
                         @JsonInclude(JsonInclude.Include.NON_NULL) String explanation) {
}
