package com.wortweg;

import com.fasterxml.jackson.databind.JsonNode;
import com.wortweg.content.ContentService;
import com.wortweg.content.Exercise;
import com.wortweg.support.Answers;
import com.wortweg.support.IntegrationTestBase;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** "Why was I wrong?" without an API key (spec 09 §2, §5): basic explanations, only for wrong answers, user-scoped. */
class ExplainIT extends IntegrationTestBase {

    @Autowired
    ContentService content;

    @Test
    void vocabWrongAnswerGetsBasicExplanation() throws Exception {
        String token = register("explain-v@example.com", null);
        var word = content.snapshot().words().stream().filter(w -> w.isNoun()).findFirst().orElseThrow();
        JsonNode r = postOk("/explain", token, Map.of("kind", "VOCAB", "wordId", word.id(),
                "mode", "EN_TO_DE_TYPE", "answer", "xyz"));
        assertThat(r.get("source").asText()).isEqualTo("BASIC");
        assertThat(r.get("cached").asBoolean()).isFalse();
        assertThat(r.get("aiUnavailableReason").asText()).contains("not configured");
        assertThat(r.get("remainingToday").isNull()).isTrue();
        assertThat(r.at("/explanation/summary").asText()).contains(word.germanTarget()).contains("xyz");
        assertThat(r.at("/explanation/rule").asText()).contains("article");
        assertThat(mongo.getCollection("ai_usage").countDocuments()).as("no AI call, nothing counted").isZero();
    }

    @Test
    void correctAnswersAreNotExplained() throws Exception {
        String token = register("explain-c@example.com", null);
        var word = content.snapshot().words().get(0);
        call(post("/explain"), token, Map.of("kind", "VOCAB", "wordId", word.id(), "mode", "EN_TO_DE_TYPE",
                "answer", word.germanTarget()), status().isBadRequest());
        call(post("/explain"), token, Map.of("kind", "VOCAB", "wordId", word.id()), status().isBadRequest());
        call(post("/explain"), null, Map.of("kind", "VOCAB"), status().isUnauthorized());
    }

    @Test
    void exerciseItemsAreScopedToTheOwner() throws Exception {
        String owner = register("explain-o@example.com", null);
        String other = register("explain-x@example.com", null);
        Exercise rd = content.exercise("rd-easy-01");
        JsonNode attempt = call(post("/exercises/rd-easy-01/attempts"), owner, Answers.wrongReading(rd), status().isCreated());
        String attemptId = attempt.get("attemptId").asText();
        Exercise.Question q = rd.reading().questions().get(0);

        JsonNode r = postOk("/explain", owner, Map.of("kind", "EXERCISE", "attemptId", attemptId, "itemId", q.id()));
        assertThat(r.get("source").asText()).isEqualTo("BASIC");
        assertThat(r.at("/explanation/summary").asText()).contains(q.options().get(q.answerIndex()));
        assertThat(r.at("/explanation/rule").isNull()).as("the item explanation is already on screen").isTrue();

        call(post("/explain"), other, Map.of("kind", "EXERCISE", "attemptId", attemptId, "itemId", q.id()),
                status().isNotFound());
        call(post("/explain"), owner, Map.of("kind", "EXERCISE", "attemptId", attemptId, "itemId", "nope"),
                status().isNotFound());
    }

    @Test
    void correctItemsAndWritingAreRejected() throws Exception {
        String token = register("explain-w@example.com", null);
        Exercise rd = content.exercise("rd-easy-01");
        JsonNode ok = call(post("/exercises/rd-easy-01/attempts"), token, Answers.correct(rd, null), status().isCreated());
        call(post("/explain"), token, Map.of("kind", "EXERCISE", "attemptId", ok.get("attemptId").asText(),
                "itemId", rd.reading().questions().get(0).id()), status().isBadRequest());

        Exercise wr = content.exercise("wr-easy-01");
        JsonNode w = call(post("/exercises/wr-easy-01/attempts"), token, Answers.correct(wr, null), status().isCreated());
        call(post("/explain"), token, Map.of("kind", "EXERCISE", "attemptId", w.get("attemptId").asText(),
                "itemId", "x"), status().isBadRequest());
    }
}
