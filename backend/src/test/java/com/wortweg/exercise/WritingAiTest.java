package com.wortweg.exercise;

import com.wortweg.ai.AiUnavailableException;
import com.wortweg.ai.ClaudeClient;
import com.wortweg.config.AppProperties;
import com.wortweg.content.Exercise;
import com.wortweg.content.ExerciseType;
import com.wortweg.content.Level;
import org.junit.jupiter.api.Test;
import org.springframework.web.client.RestClient;

import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** 06 §5 "Writing (AI)": JSON-only parsing, bounds, graceful fallback, user text never in the system prompt. */
class WritingAiTest {

    private static final Exercise EX = new Exercise("wr-easy-01", ExerciseType.WRITING, Level.EASY, "T", "t", "i", 5,
            List.of(), null, null, new Exercise.Writing("Introduce yourself to the group", List.of(), 25, 60, 3,
            "Hallo ...", List.of("verb in second position")));

    private static final String GOOD = """
            {"correctedText":"Ich heiße Anna.","summary":"Good.","issues":[{"original":"heisse","correction":"heiße","explanation":"ß","category":"SPELLING"},{"original":"x","correction":"y","explanation":"z","category":"weird"}],"scoreAdjustment":-5}""";

    static class StubClient extends ClaudeClient {
        final AtomicInteger calls = new AtomicInteger();
        String reply;
        boolean fail;
        String lastSystem;
        String lastUser;

        StubClient(String key) {
            super(new AppProperties(null, null, null,
                    new AppProperties.Ai(null, key, "test-model", 30, "http://localhost:1"), null), RestClient.builder());
        }

        @Override
        public String complete(String systemPrompt, String userContent, int maxTokens) throws AiUnavailableException {
            calls.incrementAndGet();
            lastSystem = systemPrompt;
            lastUser = userContent;
            if (fail) {
                throw new AiUnavailableException("AI service timed out or is unreachable");
            }
            return reply;
        }
    }

    @Test
    void parsesJsonInsideCodeFences() throws Exception {
        AiFeedback f = AiFeedbackParser.parse("```json\n" + GOOD + "\n```");
        assertThat(f.correctedText()).isEqualTo("Ich heiße Anna.");
        assertThat(f.issues()).hasSize(2);
        assertThat(f.issues().get(1).category()).as("unknown category → STYLE").isEqualTo("STYLE");
        assertThat(f.scoreAdjustment()).isEqualTo(-5);
    }

    @Test
    void parsesJsonWithSurroundingProse() throws Exception {
        assertThat(AiFeedbackParser.parse("Here you go:\n" + GOOD + "\nThanks").summary()).isEqualTo("Good.");
    }

    @Test
    void scoreAdjustmentIsClampedToBounds() throws Exception {
        assertThat(AiFeedbackParser.parse(GOOD.replace("-5", "-50")).scoreAdjustment()).isEqualTo(-20);
        assertThat(AiFeedbackParser.parse(GOOD.replace("-5", "25")).scoreAdjustment()).isEqualTo(10);
        assertThat(AiFeedbackParser.clampAdjustment(3.4)).isEqualTo(3);
    }

    @Test
    void invalidRepliesAreRejected() {
        assertThatThrownBy(() -> AiFeedbackParser.parse("not json")).isInstanceOf(AiFeedbackParser.InvalidAiResponse.class);
        assertThatThrownBy(() -> AiFeedbackParser.parse("{\"summary\":\"x\"}")).isInstanceOf(AiFeedbackParser.InvalidAiResponse.class);
        assertThatThrownBy(() -> AiFeedbackParser.parse(GOOD.replace("-5", "\"-5\"")))
                .isInstanceOf(AiFeedbackParser.InvalidAiResponse.class);
        assertThatThrownBy(() -> AiFeedbackParser.parse("{broken")).isInstanceOf(AiFeedbackParser.InvalidAiResponse.class);
    }

    @Test
    void graderCallsOnceAndKeepsUserTextOutOfSystemPrompt() {
        StubClient client = new StubClient("test-key");
        client.reply = GOOD;
        WritingAiGrader grader = new WritingAiGrader(client);
        WritingAiGrader.Outcome o = grader.review(EX, "SECRET LEARNER TEXT", List.of());
        assertThat(o.feedback()).isNotNull();
        assertThat(o.unavailableReason()).isNull();
        assertThat(client.calls.get()).isEqualTo(1);
        assertThat(client.lastUser).isEqualTo("SECRET LEARNER TEXT");
        assertThat(client.lastSystem).doesNotContain("SECRET LEARNER TEXT")
                .contains("A1").contains("Introduce yourself").contains("verb in second position").contains("JSON only");
    }

    @Test
    void graderFallsBackOnErrorsAndInvalidJson() {
        StubClient client = new StubClient("test-key");
        client.fail = true;
        WritingAiGrader.Outcome o = new WritingAiGrader(client).review(EX, "text", List.of());
        assertThat(o.feedback()).isNull();
        assertThat(o.unavailableReason()).contains("timed out");

        client.fail = false;
        client.reply = "Sorry, I can't.";
        WritingAiGrader.Outcome bad = new WritingAiGrader(client).review(EX, "text", List.of());
        assertThat(bad.feedback()).isNull();
        assertThat(bad.unavailableReason()).isEqualTo("AI feedback could not be read");
    }

    @Test
    void disabledWithoutKey() {
        StubClient client = new StubClient("");
        WritingAiGrader.Outcome o = new WritingAiGrader(client).review(EX, "text", List.of());
        assertThat(o.feedback()).isNull();
        assertThat(client.calls.get()).isZero();
        assertThat(o.unavailableReason()).contains("not configured");
    }
}
