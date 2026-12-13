package com.wortweg;

import com.fasterxml.jackson.databind.JsonNode;
import com.wortweg.content.ContentService;
import com.wortweg.content.Exercise;
import com.wortweg.support.Answers;
import com.wortweg.support.IntegrationTestBase;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.Duration;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Exercise attempts: grading, reveal, best score, XP, writing without AI (AC7). */
class ExerciseIT extends IntegrationTestBase {

    @Autowired
    ContentService content;

    @Test
    void readingAttemptsBestAndXp() throws Exception {
        String token = register("ex@example.com", null);
        Exercise rd = content.exercise("rd-easy-01");
        JsonNode first = call(post("/exercises/rd-easy-01/attempts"), token, Answers.correct(rd, null), status().isCreated());
        assertThat(first.get("score").asInt()).isEqualTo(100);
        assertThat(first.get("passed").asBoolean()).isTrue();
        assertThat(first.get("graderType").asText()).isEqualTo("AUTO");
        assertThat(first.get("isBest").asBoolean()).isTrue();
        assertThat(first.get("xpEarned").asInt()).isEqualTo(15); // 10 + first-pass bonus 5
        assertThat(first.at("/reveal/passageEn").asText()).isNotBlank();
        assertThat(first.get("reveal").has("modelAnswerDe")).isFalse();
        assertThat(first.get("itemResults")).hasSize(rd.reading().questions().size());
        assertThat(first.at("/itemResults/0/explanation").asText()).isNotBlank();
        assertThat(first.has("writingFeedback")).isFalse();

        clock.advance(Duration.ofMinutes(5));
        JsonNode second = call(post("/exercises/rd-easy-01/attempts"), token, Answers.wrongReading(rd), status().isCreated());
        assertThat(second.get("score").asInt()).isZero();
        assertThat(second.get("isBest").asBoolean()).isFalse();
        assertThat(second.get("xpEarned").asInt()).isZero();

        clock.advance(Duration.ofMinutes(5));
        JsonNode third = call(post("/exercises/rd-easy-01/attempts"), token, Answers.correct(rd, null), status().isCreated());
        assertThat(third.get("xpEarned").asInt()).as("no second first-pass bonus").isEqualTo(10);
        assertThat(third.get("isBest").asBoolean()).as("ties are not a new best").isFalse();

        JsonNode list = getOk("/exercises/rd-easy-01/attempts", token);
        assertThat(list).hasSize(3);
        assertThat(list.get(0).get("attemptId").asText()).isEqualTo(third.get("attemptId").asText());
        assertThat(list.get(2).get("isBest").asBoolean()).isTrue();
        assertThat(list.get(0).get("isBest").asBoolean()).isFalse();

        JsonNode progress = getOk("/exercises/progress?type=READING", token);
        assertThat(progress).hasSize(1);
        assertThat(progress.get(0).get("bestScore").asInt()).isEqualTo(100);
        assertThat(progress.get(0).get("attempts").asInt()).isEqualTo(3);
        assertThat(progress.get(0).get("passed").asBoolean()).isTrue();
        assertThat(getOk("/exercises/progress?type=WRITING", token)).isEmpty();
    }

    @Test
    void listeningAttempt() throws Exception {
        String token = register("ls@example.com", null);
        Exercise ls = content.exercise("ls-easy-01");
        JsonNode r = call(post("/exercises/ls-easy-01/attempts"), token, Answers.correct(ls, null), status().isCreated());
        assertThat(r.get("score").asInt()).isEqualTo(100);
        assertThat(r.at("/reveal/audioText").asText()).isEqualTo(ls.listening().audioText());
    }

    @Test
    void writingUsesRubricWithoutAiKey() throws Exception {
        String token = register("wr@example.com", null);
        Exercise wr = content.exercise("wr-easy-01");
        JsonNode r = call(post("/exercises/wr-easy-01/attempts"), token, Answers.correct(wr, null), status().isCreated());
        assertThat(r.get("graderType").asText()).isEqualTo("RUBRIC");
        assertThat(r.at("/writingFeedback/rubric/criteria")).hasSize(5);
        assertThat(r.at("/writingFeedback/aiUnavailableReason").asText()).isNotBlank();
        assertThat(r.at("/writingFeedback").has("ai")).isFalse();
        assertThat(r.at("/reveal/modelAnswerDe").asText()).isEqualTo(wr.writing().modelAnswerDe());
        assertThat(r.get("score").asInt()).as("the model answer meets its own constraints").isGreaterThanOrEqualTo(85);
        assertThat(r.get("itemResults")).isEmpty();
    }

    @Test
    void validation() throws Exception {
        String token = register("val@example.com", null);
        call(post("/exercises/wr-easy-01/attempts"), token,
                Map.of("answers", Map.of("kind", "WRITING", "text", "a".repeat(2001))), status().isBadRequest());
        JsonNode mismatch = call(post("/exercises/wr-easy-01/attempts"), token,
                Map.of("answers", Map.of("kind", "READING", "choices", Map.of())), status().isBadRequest());
        assertThat(mismatch.get("error").asText()).isEqualTo("VALIDATION_FAILED");
        call(post("/exercises/wr-easy-01/attempts"), token, Map.of("answers", Map.of("kind", "SINGING")),
                status().isBadRequest());
        call(post("/exercises/nope-01/attempts"), token,
                Map.of("answers", Map.of("kind", "WRITING", "text", "x")), status().isNotFound());
        call(post("/exercises/rd-easy-01/attempts"), null,
                Map.of("answers", Map.of("kind", "READING", "choices", Map.of())), status().isUnauthorized());
    }
}
