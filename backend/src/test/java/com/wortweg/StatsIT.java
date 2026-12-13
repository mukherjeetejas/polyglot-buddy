package com.wortweg;

import com.fasterxml.jackson.databind.JsonNode;
import com.wortweg.content.ContentService;
import com.wortweg.support.Answers;
import com.wortweg.support.IntegrationTestBase;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Write-side stats (user_stats + activity_days updated with each action) and the stats endpoints. */
class StatsIT extends IntegrationTestBase {

    @Autowired
    ContentService content;

    @Test
    void statsFollowActions() throws Exception {
        String token = register("stats@example.com", "Asia/Kolkata");
        JsonNode empty = getOk("/stats/overview", token);
        assertThat(empty.get("xp").asLong()).isZero();
        assertThat(empty.at("/wordsByStatus/NOT_INTRODUCED").asInt()).isEqualTo(450);
        assertThat(empty.at("/skills/VOCAB/answers").asInt()).isZero();

        postOk("/vocab/introduce", token, Map.of("wordIds", List.of("w-easy-001", "w-easy-002")));
        postOk("/vocab/answers", token, Map.of("wordId", "w-easy-001", "mode", "EN_TO_DE_TYPE", "answer", "Hallo",
                "responseMs", 1000)); // +2
        clock.advance(Duration.ofMinutes(4));
        postOk("/vocab/answers", token, Map.of("wordId", "w-easy-002", "mode", "EN_TO_DE_TYPE", "answer", "nope",
                "responseMs", 1000)); // +0
        clock.advance(Duration.ofMinutes(30)); // gap capped at 10 minutes
        call(post("/exercises/rd-easy-01/attempts"), token, Answers.correct(content.exercise("rd-easy-01"), null),
                status().isCreated()); // +15

        JsonNode o = getOk("/stats/overview", token);
        assertThat(o.get("xp").asLong()).isEqualTo(17);
        assertThat(o.get("currentStreak").asInt()).isEqualTo(1);
        assertThat(o.at("/wordsByStatus/LEARNING").asInt()).isEqualTo(2);
        assertThat(o.at("/wordsByStatus/NOT_INTRODUCED").asInt()).isEqualTo(448);
        assertThat(o.at("/skills/VOCAB/answers").asInt()).isEqualTo(2);
        assertThat(o.at("/skills/VOCAB/accuracy").asDouble()).isEqualTo(0.5);
        assertThat(o.at("/skills/READING/avg").asInt()).isEqualTo(100);
        assertThat(o.at("/skills/READING/attempts").asInt()).isEqualTo(1);
        assertThat(o.at("/skills/WRITING/attempts").asInt()).isZero();
        assertThat(o.get("dueNow").asInt()).isEqualTo(2);
        assertThat(o.get("trackPercent").asInt()).isZero();

        JsonNode activity = getOk("/stats/activity", token);
        assertThat(activity).hasSize(1);
        assertThat(activity.get(0).get("date").asText()).isEqualTo("2026-12-14");
        assertThat(activity.get(0).get("xp").asInt()).isEqualTo(17);
        assertThat(activity.get(0).get("answers").asInt()).isEqualTo(2);
        assertThat(activity.get(0).get("minutes").asInt()).isEqualTo(14); // 0 + 4 + min(30, 10)
        assertThat(getOk("/stats/activity?from=2026-12-01&to=2026-12-13", token)).isEmpty();
        call(get("/stats/activity?from=2026-12-20&to=2026-12-01"), token, null, status().isBadRequest());

        JsonNode acc = getOk("/stats/history?metric=vocabAccuracy", token);
        assertThat(acc).hasSize(1);
        assertThat(acc.get(0).get("value").asDouble()).isEqualTo(0.5);
        JsonNode intro = getOk("/stats/history?metric=wordsIntroduced", token);
        assertThat(intro).hasSize(90);
        assertThat(intro.get(89).get("date").asText()).isEqualTo("2026-12-14");
        assertThat(intro.get(89).get("value").asInt()).isEqualTo(2);
        assertThat(intro.get(0).get("value").asInt()).isZero();
        assertThat(getOk("/stats/history?metric=skillScore&type=READING", token).get(0).get("value").asInt()).isEqualTo(100);
        assertThat(getOk("/stats/history?metric=skillScore&type=WRITING", token)).isEmpty();
        call(get("/stats/history?metric=nonsense"), token, null, status().isBadRequest());

        // next local day keeps the streak going; skipping a day shows it as broken
        clock.set(Instant.parse("2026-12-15T05:00:00Z"));
        postOk("/vocab/answers", token, Map.of("wordId", "w-easy-001", "mode", "EN_TO_DE_TYPE", "answer", "Hallo",
                "responseMs", 1000));
        assertThat(getOk("/stats/overview", token).get("currentStreak").asInt()).isEqualTo(2);
        clock.set(Instant.parse("2026-12-17T05:00:00Z"));
        JsonNode later = getOk("/stats/overview", token);
        assertThat(later.get("currentStreak").asInt()).isZero();
        assertThat(later.get("longestStreak").asInt()).isEqualTo(2);
    }
}
