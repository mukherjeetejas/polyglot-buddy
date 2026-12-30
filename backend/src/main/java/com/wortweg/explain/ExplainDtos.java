package com.wortweg.explain;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.wortweg.vocab.VocabMode;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

/** "Why was I wrong?" request/response types (04-api-contract.md, "Explanations"; spec 09 §2). */
public final class ExplainDtos {

    private ExplainDtos() {
    }

    public enum Kind { VOCAB, EXERCISE }

    public enum Source { AI, BASIC }

    @Schema(name = "ExplainRequest", description = "VOCAB: wordId + mode + answer. EXERCISE: attemptId + itemId.")
    public record ExplainRequest(@NotNull Kind kind,
                                 @Size(max = 64) String wordId,
                                 VocabMode mode,
                                 @Size(max = 200) String answer,
                                 @Size(max = 64) String attemptId,
                                 @Size(max = 64) String itemId) {
    }

    @Schema(name = "ExplanationExample")
    public record Example(String de, String en) {
    }

    @Schema(name = "Explanation")
    public record Explanation(String summary,
                              @Schema(nullable = true) String rule,
                              List<Example> examples,
                              @Schema(nullable = true) String tip) {
    }

    @Schema(name = "ExplainResult")
    public record ExplainResult(Source source,
                                @Schema(description = "true when served from the shared cache") boolean cached,
                                Explanation explanation,
                                @JsonInclude(JsonInclude.Include.NON_NULL) String aiUnavailableReason,
                                @Schema(nullable = true, description = "AI calls left today; null when AI is off")
                                Integer remainingToday) {
    }
}
