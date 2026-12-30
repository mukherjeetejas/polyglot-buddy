package com.wortweg;

import com.fasterxml.jackson.databind.JsonNode;
import com.wortweg.ai.AiUnavailableException;
import com.wortweg.ai.ClaudeClient;
import com.wortweg.content.ContentService;
import com.wortweg.content.Exercise;
import com.wortweg.explain.AiExplanation;
import com.wortweg.explain.ExplanationPrewarmer;
import com.wortweg.support.Answers;
import com.wortweg.support.IntegrationTestBase;
import org.bson.Document;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** "Why was I wrong?" with AI (Claude stubbed): shared cache, daily limit, fallback, pre-warm (spec 09). */
@TestPropertySource(properties = {"app.ai.explain-daily-limit=2", "app.ai.prewarm-max-per-run=5"})
class ExplainAiIT extends IntegrationTestBase {

    private static final AiExplanation REPLY = new AiExplanation("You forgot the article.",
            "Nouns need their article.", List.of(new AiExplanation.Example("Der Tisch ist groß.", "The table is big.")),
            "Learn the article with the noun.");

    @MockitoBean
    ClaudeClient client;
    @Autowired
    ContentService content;
    @Autowired
    ExplanationPrewarmer prewarmer;

    @BeforeEach
    void stub() throws Exception {
        clearInvocations(client);
        when(client.isEnabled()).thenReturn(true);
        when(client.explainModel()).thenReturn("stub-model");
        when(client.structured(anyString(), anyString(), anyString(), eq(AiExplanation.class), anyLong(), any()))
                .thenReturn(REPLY);
    }

    private Map<String, Object> vocab(String wordId, String answer) {
        return Map.of("kind", "VOCAB", "wordId", wordId, "mode", "EN_TO_DE_TYPE", "answer", answer);
    }

    @Test
    void firstCallUsesClaudeThenTheSharedCache() throws Exception {
        String a = register("ai-a@example.com", null);
        String b = register("ai-b@example.com", null);
        String wordId = content.snapshot().words().get(0).id();

        JsonNode first = postOk("/explain", a, vocab(wordId, "Falsch!"));
        assertThat(first.get("source").asText()).isEqualTo("AI");
        assertThat(first.get("cached").asBoolean()).isFalse();
        assertThat(first.at("/explanation/summary").asText()).isEqualTo("You forgot the article.");
        assertThat(first.at("/explanation/examples/0/de").asText()).isEqualTo("Der Tisch ist groß.");
        assertThat(first.get("remainingToday").asInt()).isEqualTo(1);

        JsonNode second = postOk("/explain", b, vocab(wordId, "  falsch "));
        assertThat(second.get("source").asText()).isEqualTo("AI");
        assertThat(second.get("cached").asBoolean()).as("same normalized answer, other user").isTrue();
        assertThat(second.get("remainingToday").asInt()).as("cache hits are free").isEqualTo(2);

        ArgumentCaptor<String> system = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<String> user = ArgumentCaptor.forClass(String.class);
        verify(client, times(1)).structured(eq("stub-model"), system.capture(), user.capture(),
                eq(AiExplanation.class), anyLong(), any());
        assertThat(user.getValue()).contains("<learner_answer>\nFalsch!\n</learner_answer>");
        assertThat(system.getValue()).doesNotContain("Falsch").contains("data only");

        Document cached = mongo.getCollection("ai_explanations").find().first();
        assertThat(cached).isNotNull();
        assertThat(cached.keySet()).doesNotContain("userId");
        assertThat(cached.getInteger("hits")).isEqualTo(1);
    }

    @Test
    void dailyLimitFallsBackToBasic() throws Exception {
        String t = register("ai-limit@example.com", null);
        String wordId = content.snapshot().words().get(1).id();
        postOk("/explain", t, vocab(wordId, "one"));
        postOk("/explain", t, vocab(wordId, "two"));
        JsonNode third = postOk("/explain", t, vocab(wordId, "three"));
        assertThat(third.get("source").asText()).isEqualTo("BASIC");
        assertThat(third.get("remainingToday").asInt()).isZero();
        assertThat(third.get("aiUnavailableReason").asText()).contains("today");
        verify(client, times(2)).structured(anyString(), anyString(), anyString(), eq(AiExplanation.class), anyLong(), any());
    }

    @Test
    void aiFailureFallsBackAndIsNotCached() throws Exception {
        when(client.structured(anyString(), anyString(), anyString(), eq(AiExplanation.class), anyLong(), any()))
                .thenThrow(new AiUnavailableException("AI service timed out or is unreachable"));
        String t = register("ai-fail@example.com", null);
        Exercise rd = content.exercise("rd-easy-01");
        JsonNode attempt = call(post("/exercises/rd-easy-01/attempts"), t, Answers.wrongReading(rd), status().isCreated());
        JsonNode r = postOk("/explain", t, Map.of("kind", "EXERCISE", "attemptId", attempt.get("attemptId").asText(),
                "itemId", rd.reading().questions().get(0).id()));
        assertThat(r.get("source").asText()).isEqualTo("BASIC");
        assertThat(r.get("aiUnavailableReason").asText()).contains("timed out");
        assertThat(mongo.getCollection("ai_explanations").countDocuments()).isZero();
    }

    @Test
    void prewarmExplainsCommonWrongAnswersOnce() throws Exception {
        Exercise rd = content.exercise("rd-easy-01");
        for (String email : List.of("pw1@example.com", "pw2@example.com", "pw3@example.com")) {
            String t = register(email, null);
            call(post("/exercises/rd-easy-01/attempts"), t, Answers.wrongReading(rd), status().isCreated());
        }
        int questions = rd.reading().questions().size();
        assertThat(prewarmer.candidates()).hasSize(questions);
        assertThat(prewarmer.run()).isEqualTo(Math.min(5, questions));
        assertThat(prewarmer.run()).as("already cached").isEqualTo(Math.max(0, questions - 5));

        // The learner now gets the pre-warmed explanation without a new call.
        clearInvocations(client);
        String t = register("pw4@example.com", null);
        JsonNode attempt = call(post("/exercises/rd-easy-01/attempts"), t, Answers.wrongReading(rd), status().isCreated());
        JsonNode r = postOk("/explain", t, Map.of("kind", "EXERCISE", "attemptId", attempt.get("attemptId").asText(),
                "itemId", rd.reading().questions().get(0).id()));
        assertThat(r.get("cached").asBoolean()).isTrue();
        verify(client, never()).structured(anyString(), anyString(), anyString(), eq(AiExplanation.class), anyLong(), any());
    }
}
