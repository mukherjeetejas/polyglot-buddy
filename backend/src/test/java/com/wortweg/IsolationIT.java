package com.wortweg;

import com.fasterxml.jackson.databind.JsonNode;
import com.wortweg.content.ContentService;
import com.wortweg.support.Answers;
import com.wortweg.support.IntegrationTestBase;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** AC2: two users at the same time never see each other's data. */
class IsolationIT extends IntegrationTestBase {

    @Autowired
    ContentService content;

    @Test
    void twoUsersAreIsolated() throws Exception {
        String alice = register("alice@example.com", "Asia/Kolkata");
        String bob = register("bob@example.com", "Europe/Berlin");

        // Alice does a bit of everything
        postOk("/lessons/1/start", alice, null);
        postOk("/vocab/introduce", alice, Map.of("wordIds", List.of("w-medium-001")));
        postOk("/vocab/answers", alice, Map.of("wordId", "w-easy-001", "mode", "EN_TO_DE_TYPE", "answer", "x",
                "responseMs", 1000));
        call(post("/exercises/rd-easy-01/attempts"), alice, Answers.correct(content.exercise("rd-easy-01"), 1),
                status().isCreated());
        patchOk("/me/settings", alice, Map.of("theme", "dark"));
        // Bob tries to sneak a userId in a body: it is ignored
        postOk("/vocab/introduce", bob, Map.of("wordIds", List.of("w-hard-001"),
                "userId", getOk("/me", alice).get("id").asText()));

        // Alice sees her data
        assertThat(getOk("/vocab/progress?status=LEARNING", alice)).hasSize(5);
        assertThat(getOk("/exercises/rd-easy-01/attempts", alice)).hasSize(1);
        assertThat(getOk("/lessons/1/run", alice).get("status").asText()).isEqualTo("IN_PROGRESS");
        assertThat(getOk("/stats/overview", alice).get("xp").asLong()).isGreaterThan(0);

        // Bob sees none of Alice's
        JsonNode bobLearning = getOk("/vocab/progress?status=LEARNING", bob);
        assertThat(bobLearning).hasSize(1);
        assertThat(bobLearning.get(0).get("wordId").asText()).isEqualTo("w-hard-001");
        assertThat(getOk("/vocab/progress/w-easy-001", bob).get("status").asText()).isEqualTo("NOT_INTRODUCED");
        assertThat(getOk("/vocab/weak", bob)).isEmpty();
        assertThat(getOk("/exercises/rd-easy-01/attempts", bob)).isEmpty();
        assertThat(getOk("/exercises/progress", bob)).isEmpty();
        assertThat(getOk("/lessons/1/run", bob).get("status").asText()).isEqualTo("AVAILABLE");
        assertThat(getOk("/lessons/track", bob).get(0).get("status").asText()).isEqualTo("AVAILABLE");
        JsonNode bobStats = getOk("/stats/overview", bob);
        assertThat(bobStats.get("xp").asLong()).isZero();
        assertThat(bobStats.at("/skills/READING/attempts").asInt()).isZero();
        assertThat(bobStats.at("/wordsByStatus/LEARNING").asInt()).isEqualTo(1);
        assertThat(getOk("/stats/activity", bob)).allMatch(d -> d.get("xp").asInt() == 0);
        assertThat(getOk("/me", bob).at("/settings/theme").asText()).isEqualTo("system");
        assertThat(getOk("/vocab/session", bob).get("items")).hasSize(1);

        // the user collections hold both users' rows, each scoped by userId
        String aliceId = getOk("/me", alice).get("id").asText();
        assertThat(mongo.getCollection("word_progress").countDocuments(new org.bson.Document("userId", aliceId)))
                .isEqualTo(5);
    }
}
