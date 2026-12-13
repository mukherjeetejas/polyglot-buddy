package com.wortweg.exercise;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.wortweg.config.EngineConfig;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/** Defensive parsing of the model's JSON reply (06 §5, "Writing (AI)"). Pure. */
public final class AiFeedbackParser {

    static final Set<String> CATEGORIES = Set.of("GRAMMAR", "SPELLING", "WORD_CHOICE", "WORD_ORDER", "STYLE");
    private static final int MAX_ISSUES = 25;
    private static final int MAX_TEXT = 4000;
    private static final ObjectMapper JSON = new ObjectMapper();

    private AiFeedbackParser() {
    }

    public static class InvalidAiResponse extends Exception {
        public InvalidAiResponse(String message) {
            super(message);
        }
    }

    public static AiFeedback parse(String reply) throws InvalidAiResponse {
        if (reply == null || reply.isBlank()) {
            throw new InvalidAiResponse("empty reply");
        }
        String s = stripFences(reply.trim());
        int start = s.indexOf('{');
        int end = s.lastIndexOf('}');
        if (start < 0 || end <= start) {
            throw new InvalidAiResponse("no JSON object in reply");
        }
        JsonNode root;
        try {
            root = JSON.readTree(s.substring(start, end + 1));
        } catch (Exception e) {
            throw new InvalidAiResponse("invalid JSON");
        }
        if (root == null || !root.isObject()) {
            throw new InvalidAiResponse("reply is not a JSON object");
        }
        JsonNode corrected = root.get("correctedText");
        JsonNode summary = root.get("summary");
        JsonNode adj = root.get("scoreAdjustment");
        if (corrected == null || !corrected.isTextual() || summary == null || !summary.isTextual()) {
            throw new InvalidAiResponse("missing correctedText or summary");
        }
        if (adj == null || !adj.isNumber()) {
            throw new InvalidAiResponse("missing numeric scoreAdjustment");
        }
        int adjustment = clampAdjustment(adj.asDouble());

        List<AiFeedback.Issue> issues = new ArrayList<>();
        JsonNode list = root.get("issues");
        if (list != null && list.isArray()) {
            for (JsonNode i : list) {
                if (issues.size() >= MAX_ISSUES) {
                    break;
                }
                if (!i.isObject()) {
                    continue;
                }
                String category = text(i, "category").toUpperCase(Locale.ROOT).replace(' ', '_');
                issues.add(new AiFeedback.Issue(text(i, "original"), text(i, "correction"), text(i, "explanation"),
                        CATEGORIES.contains(category) ? category : "STYLE"));
            }
        } else if (list != null && !list.isNull()) {
            throw new InvalidAiResponse("issues is not an array");
        }
        return new AiFeedback(cap(corrected.asText()), cap(summary.asText()), issues, adjustment);
    }

    /** scoreAdjustment ∈ [-20, +10]; out-of-range values are clamped to the bounds. */
    public static int clampAdjustment(double value) {
        if (Double.isNaN(value)) {
            return 0;
        }
        long rounded = Math.round(value);
        return (int) Math.max(EngineConfig.AI_SCORE_ADJ_MIN, Math.min(EngineConfig.AI_SCORE_ADJ_MAX, rounded));
    }

    static String stripFences(String s) {
        String out = s;
        if (out.startsWith("```")) {
            int nl = out.indexOf('\n');
            out = nl < 0 ? out.substring(3) : out.substring(nl + 1);
        }
        if (out.endsWith("```")) {
            out = out.substring(0, out.length() - 3);
        }
        return out.trim();
    }

    private static String text(JsonNode n, String field) {
        JsonNode v = n.get(field);
        return v == null || v.isNull() ? "" : cap(v.asText());
    }

    private static String cap(String s) {
        return s.length() > MAX_TEXT ? s.substring(0, MAX_TEXT) : s;
    }
}
