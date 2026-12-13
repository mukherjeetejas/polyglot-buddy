package com.wortweg;

import com.fasterxml.jackson.databind.JsonNode;
import com.wortweg.support.IntegrationTestBase;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Vocabulary endpoints, server-side checking, and AC5 (3 wrong in a row → weak + in the next session). */
class VocabIT extends IntegrationTestBase {

    private static final List<String> WORDS = List.of("w-easy-001", "w-easy-002", "w-easy-003", "w-easy-004");

    @Test
    void introduceProgressAndSession() throws Exception {
        String token = register("v@example.com", null);
        JsonNode intro = postOk("/vocab/introduce", token, Map.of("wordIds", WORDS));
        assertThat(intro).hasSize(4);
        assertThat(intro.get(0).get("status").asText()).isEqualTo("LEARNING");
        assertThat(intro.get(0).get("box").asInt()).isZero();
        assertThat(intro.get(0).get("dueAt").asText()).isEqualTo("2026-12-14T06:00:00Z");
        assertThat(intro.get(0).get("recentAccuracy").isNull()).isTrue();

        JsonNode all = getOk("/vocab/progress", token);
        assertThat(all).hasSize(450);
        assertThat(getOk("/vocab/progress?status=NOT_INTRODUCED", token)).hasSize(446);
        assertThat(getOk("/vocab/progress?level=EASY&status=LEARNING", token)).hasSize(4);

        JsonNode session = getOk("/vocab/session?size=20", token);
        assertThat(session.get("items")).hasSize(4);
        for (JsonNode item : session.get("items")) {
            assertThat(item.get("itemId").asText()).isNotBlank();
            String mode = item.get("mode").asText();
            if (mode.equals("DE_TO_EN_CHOICE")) {
                assertThat(item.get("options")).hasSize(4);
            }
            if (mode.equals("LISTEN_TYPE")) {
                assertThat(item.get("prompt").asText()).isEmpty();
                assertThat(item.get("ttsText").asText()).isNotBlank();
            }
        }
        assertThat(session.at("/composition/due").asInt() + session.at("/composition/weak").asInt()
                + session.at("/composition/recent").asInt()).isEqualTo(4);

        call(post("/vocab/introduce"), token, Map.of("wordIds", List.of("w-nope")), status().isBadRequest());
        List<String> tooMany = new ArrayList<>();
        for (int i = 1; i <= 21; i++) {
            tooMany.add(String.format("w-medium-%03d", i));
        }
        call(post("/vocab/introduce"), token, Map.of("wordIds", tooMany), status().isBadRequest());
    }

    @Test
    void serverChecksAnswers() throws Exception {
        String token = register("a@example.com", null);
        postOk("/vocab/introduce", token, Map.of("wordIds", WORDS));
        JsonNode word = getOk("/content/words/w-easy-001", null); // Hallo
        JsonNode ok = postOk("/vocab/answers", token, Map.of("wordId", "w-easy-001", "mode", "EN_TO_DE_TYPE",
                "answer", word.get("lemma").asText(), "responseMs", 2100));
        assertThat(ok.get("correct").asBoolean()).isTrue();
        assertThat(ok.get("almost").asBoolean()).isFalse();
        assertThat(ok.get("xpEarned").asInt()).isEqualTo(2);
        assertThat(ok.at("/progress/box").asInt()).isEqualTo(1);
        assertThat(ok.at("/progress/last5").toString()).isEqualTo("[true]");
        assertThat(ok.has("note")).isFalse();

        JsonNode choice = postOk("/vocab/answers", token, Map.of("wordId", "w-easy-001", "mode", "DE_TO_EN_CHOICE",
                "answer", "goodbye", "responseMs", 900));
        assertThat(choice.get("correct").asBoolean()).isFalse();
        assertThat(choice.get("expected").asText()).isEqualTo(word.get("translation").asText());
        assertThat(choice.get("xpEarned").asInt()).isZero();

        JsonNode detail = getOk("/vocab/progress/w-easy-001", token);
        assertThat(detail.get("history")).hasSize(2);
        assertThat(detail.at("/history/0/correct").asBoolean()).isFalse();
        assertThat(detail.get("timesSeen").asInt()).isEqualTo(2);
        assertThat(getOk("/vocab/progress/w-hard-001", token).get("status").asText()).isEqualTo("NOT_INTRODUCED");

        call(post("/vocab/answers"), token, Map.of("wordId", "w-easy-001", "mode", "NOPE", "answer", "x"),
                status().isBadRequest());
    }

    @Test
    void threeWrongInARowMakesAWordWeakAndItComesBack() throws Exception {
        String token = register("weak@example.com", null);
        List<String> ids = new ArrayList<>();
        for (int i = 1; i <= 20; i++) {
            ids.add(String.format("w-easy-%03d", i));
        }
        postOk("/vocab/introduce", token, Map.of("wordIds", ids));
        // answer everything right once so most words are no longer due
        for (String id : ids) {
            JsonNode w = getOk("/content/words/" + id, null);
            postOk("/vocab/answers", token, Map.of("wordId", id, "mode", "DE_TO_EN_CHOICE",
                    "answer", w.get("translation").asText(), "responseMs", 1000));
        }
        boolean becameWeak = false;
        for (int i = 0; i < 3; i++) {
            JsonNode r = postOk("/vocab/answers", token, Map.of("wordId", "w-easy-007", "mode", "EN_TO_DE_TYPE",
                    "answer", "falsch", "responseMs", 3000));
            assertThat(r.get("correct").asBoolean()).isFalse();
            becameWeak |= r.get("becameWeak").asBoolean();
        }
        assertThat(becameWeak).isTrue();

        JsonNode weak = getOk("/vocab/weak", token);
        assertThat(weak).hasSize(1);
        assertThat(weak.get(0).get("wordId").asText()).isEqualTo("w-easy-007");
        assertThat(weak.get(0).at("/word/lemma").asText()).isNotBlank();
        assertThat(weak.get(0).get("last5").toString()).startsWith("[false,false,false");

        clock.advance(Duration.ofHours(2));
        JsonNode session = getOk("/vocab/session?size=10", token);
        List<String> sessionIds = new ArrayList<>();
        session.get("items").forEach(i -> sessionIds.add(i.get("wordId").asText()));
        assertThat(sessionIds).contains("w-easy-007");
        assertThat(session.at("/composition/weak").asInt()).isGreaterThanOrEqualTo(1);
        session.get("items").forEach(i -> {
            if (i.get("wordId").asText().equals("w-easy-007")) {
                assertThat(i.get("mode").asText()).isIn("EN_TO_DE_TYPE", "LISTEN_TYPE");
            }
        });
        JsonNode weakOnly = getOk("/vocab/session?focus=WEAK", token);
        assertThat(weakOnly.get("items")).hasSize(1);
        assertThat(getOk("/stats/overview", token).get("weakCount").asInt()).isEqualTo(1);
    }
}
