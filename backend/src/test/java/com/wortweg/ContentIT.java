package com.wortweg;

import com.fasterxml.jackson.databind.JsonNode;
import com.wortweg.content.ContentService;
import com.wortweg.content.Exercise;
import com.wortweg.support.IntegrationTestBase;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.MvcResult;

import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Content endpoints (public), counts (AC1), HTTP caching and answer-key stripping (AC4). */
class ContentIT extends IntegrationTestBase {

    @Autowired
    ContentService content;

    @Test
    void versionAndCounts() throws Exception {
        JsonNode v = getOk("/content/version", null);
        assertThat(v.get("version").asText()).isEqualTo(seedVersion());
        assertThat(v.at("/counts/words").asInt()).isEqualTo(450);
        assertThat(v.at("/counts/exercises").asInt()).isEqualTo(180);
        assertThat(v.at("/counts/lessons").asInt()).isEqualTo(100);
        MvcResult r = mvc.perform(get("/content/version")).andReturn();
        assertThat(r.getResponse().getHeader("ETag")).isNull();
    }

    @Test
    void wordsAndEtag() throws Exception {
        String etag = "\"" + seedVersion() + "\"";
        mvc.perform(get("/content/words"))
                .andExpect(status().isOk())
                .andExpect(header().string("ETag", etag))
                .andExpect(header().string("Cache-Control", "max-age=86400, public"));
        assertThat(getOk("/content/words", null)).hasSize(450);
        assertThat(getOk("/content/words?level=MEDIUM", null)).hasSize(150);
        JsonNode w = getOk("/content/words/w-easy-001", null);
        assertThat(w.get("id").asText()).isEqualTo("w-easy-001");
        assertThat(w.has("forms")).isFalse();
        assertThat(w.has("article")).as("null article is present").isTrue();
        assertThat(w.get("introducedOnDay").asInt()).isEqualTo(1);

        mvc.perform(get("/content/words").header("If-None-Match", etag))
                .andExpect(status().isNotModified())
                .andExpect(header().string("ETag", etag));
        mvc.perform(get("/content/lessons/1").header("If-None-Match", "\"0.0.1\""))
                .andExpect(status().isOk());
        call(get("/content/words?level=WRONG"), null, null, status().isBadRequest());
    }

    @Test
    void lessons() throws Exception {
        JsonNode list = getOk("/content/lessons", null);
        assertThat(list).hasSize(100);
        assertThat(list.get(0).get("newWordCount").asInt()).isEqualTo(4);
        assertThat(list.get(0).get("exerciseTypes").toString()).isEqualTo("[\"READING\",\"LISTENING\"]");
        JsonNode d1 = getOk("/content/lessons/1", null);
        assertThat(d1.get("newWords")).hasSize(4);
        assertThat(d1.get("exercises")).hasSize(2);
        assertThat(d1.at("/grammarNote/title").asText()).isEqualTo("Du vs. Sie");
        assertThat(d1.get("review").isNull()).isTrue();
        JsonNode d91 = getOk("/content/lessons/91", null);
        assertThat(d91.get("kind").asText()).isEqualTo("REVIEW");
        assertThat(d91.at("/review/weakWords").asInt()).isEqualTo(25);
        assertThat(getOk("/content/lessons/100", null).get("exercises")).hasSize(6);
        call(get("/content/lessons/101"), null, null, status().isNotFound());
    }

    @Test
    void exercisesNeverLeakAnswerKeys() throws Exception {
        assertThat(getOk("/content/exercises", null)).hasSize(180);
        assertThat(getOk("/content/exercises?type=WRITING&level=HARD", null)).hasSize(20);
        for (Exercise e : content.snapshot().exercises()) {
            MvcResult r = mvc.perform(get("/content/exercises/" + e.id())).andExpect(status().isOk()).andReturn();
            String body = r.getResponse().getContentAsString(StandardCharsets.UTF_8);
            for (String key : new String[]{"\"answerIndex\"", "\"acceptedAnswers\"", "\"explanation\"",
                    "\"passageEn\"", "\"modelAnswerDe\"", "\"answer\""}) {
                assertThat(body).as(e.id() + " must not contain " + key).doesNotContain(key);
            }
        }
        JsonNode wr = getOk("/content/exercises/wr-easy-01", null);
        assertThat(wr.at("/writing/requiredWords/0/lemma").asText()).isNotBlank();
        assertThat(wr.has("reading")).isFalse();
        JsonNode ls = getOk("/content/exercises/ls-easy-01", null);
        assertThat(ls.at("/listening/items/0/segmentText").asText()).isNotBlank();
        assertThat(ls.at("/listening/items/1/options")).hasSize(4);
    }

    @Test
    void openApiAndHealthArePublic() throws Exception {
        JsonNode api = getOk("/v3/api-docs", null);
        assertThat(api.at("/paths").has("/vocab/session")).isTrue();
        assertThat(api.at("/paths").has("/lessons/{day}/steps/{step}")).isTrue();
        assertThat(api.at("/components/schemas").has("ExercisePublic")).isTrue();
        mvc.perform(get("/swagger-ui.html")).andExpect(status().is3xxRedirection());
        assertThat(getOk("/actuator/health", null).get("status").asText()).isEqualTo("UP");
    }
}
