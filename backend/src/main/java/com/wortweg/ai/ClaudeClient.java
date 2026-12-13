package com.wortweg.ai;

import com.fasterxml.jackson.databind.JsonNode;
import com.wortweg.config.AppProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.List;
import java.util.Map;

/**
 * Minimal Claude Messages API client (optional; used for writing feedback only).
 * The API key is read from configuration (env {@code ANTHROPIC_API_KEY}) and is never logged.
 */
@Component
public class ClaudeClient {

    private static final Logger log = LoggerFactory.getLogger(ClaudeClient.class);

    private final AppProperties.Ai config;
    private final RestClient rest;

    public ClaudeClient(AppProperties props, RestClient.Builder builder) {
        this.config = props.ai();
        Duration timeout = Duration.ofSeconds(Math.max(1, config.timeoutSeconds()));
        HttpClient http = HttpClient.newBuilder().connectTimeout(timeout).build();
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(http);
        factory.setReadTimeout(timeout);
        this.rest = builder.clone()
                .baseUrl(config.baseUrl())
                .requestFactory(factory)
                .build();
        log.info("AI writing feedback {}", config.isEnabled()
                ? "enabled (model " + config.model() + ")"
                : "disabled (no ANTHROPIC_API_KEY): writing uses the rubric grader only");
    }

    public boolean isEnabled() {
        return config.isEnabled();
    }

    public String model() {
        return config.model();
    }

    /**
     * Sends one message. The learner's text goes in {@code userContent}, never in the system prompt.
     *
     * @return the concatenated text blocks of the reply
     */
    public String complete(String systemPrompt, String userContent, int maxTokens) throws AiUnavailableException {
        if (!isEnabled()) {
            throw new AiUnavailableException("AI feedback is not configured");
        }
        Map<String, Object> body = Map.of(
                "model", config.model(),
                "max_tokens", maxTokens,
                "system", systemPrompt,
                "messages", List.of(Map.of("role", "user", "content", userContent)));
        try {
            JsonNode response = rest.post()
                    .uri("/v1/messages")
                    .header("x-api-key", config.apiKey())
                    .header("anthropic-version", "2023-06-01")
                    .contentType(MediaType.APPLICATION_JSON)
                    .accept(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(JsonNode.class);
            if (response == null || !response.path("content").isArray()) {
                throw new AiUnavailableException("AI service returned an empty response");
            }
            StringBuilder text = new StringBuilder();
            for (JsonNode block : response.path("content")) {
                if ("text".equals(block.path("type").asText())) {
                    text.append(block.path("text").asText());
                }
            }
            if (text.isEmpty()) {
                throw new AiUnavailableException("AI service returned no text");
            }
            return text.toString();
        } catch (RestClientResponseException e) {
            log.warn("Claude API call failed with HTTP {}", e.getStatusCode().value());
            throw new AiUnavailableException("AI service error (HTTP " + e.getStatusCode().value() + ")");
        } catch (ResourceAccessException e) {
            log.warn("Claude API call failed: {}", e.getClass().getSimpleName());
            throw new AiUnavailableException("AI service timed out or is unreachable");
        } catch (AiUnavailableException e) {
            throw e;
        } catch (RuntimeException e) {
            log.warn("Claude API call failed: {}", e.getClass().getSimpleName());
            throw new AiUnavailableException("AI service error");
        }
    }
}
