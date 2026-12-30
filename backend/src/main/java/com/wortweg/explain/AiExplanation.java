package com.wortweg.explain;

import com.fasterxml.jackson.annotation.JsonPropertyDescription;

import java.util.List;

/** Structured-output schema for the explain call (09 §2). Kept free of Swagger annotations on purpose. */
public record AiExplanation(
        @JsonPropertyDescription("1-2 sentences to the learner: what was wrong and what is right")
        String summary,
        @JsonPropertyDescription("The grammar, spelling or meaning point behind the mistake in 1-2 sentences; empty if none")
        String rule,
        @JsonPropertyDescription("1-2 short German example sentences at the learner's level, with English translations")
        List<Example> examples,
        @JsonPropertyDescription("One memory tip, or what to look or listen for next time")
        String tip) {

    public record Example(
            @JsonPropertyDescription("German sentence") String de,
            @JsonPropertyDescription("English translation") String en) {
    }
}
