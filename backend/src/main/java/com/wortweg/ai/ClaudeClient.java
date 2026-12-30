package com.wortweg.ai;

import com.anthropic.client.AnthropicClient;
import com.anthropic.client.okhttp.AnthropicOkHttpClient;
import com.anthropic.errors.AnthropicIoException;
import com.anthropic.errors.AnthropicServiceException;
import com.anthropic.errors.RateLimitException;
import com.anthropic.models.messages.Message;
import com.anthropic.models.messages.MessageCreateParams;
import com.anthropic.models.messages.OutputConfig;
import com.anthropic.models.messages.StopReason;
import com.anthropic.models.messages.StructuredMessage;
import com.anthropic.models.messages.StructuredMessageCreateParams;
import com.anthropic.models.messages.StructuredOutputConfig;
import com.wortweg.config.AppProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.time.Duration;

/**
 * Claude client (official Anthropic Java SDK). Optional: every AI feature has a non-AI fallback (spec 09).
 * The API key is read from configuration (env {@code ANTHROPIC_API_KEY}) and is never logged.
 * Learner text always goes in the user message, never in the system prompt.
 */
@Component
public class ClaudeClient {

    private static final Logger log = LoggerFactory.getLogger(ClaudeClient.class);

    private final AppProperties.Ai config;
    private volatile AnthropicClient client;

    public ClaudeClient(AppProperties props) {
        this.config = props.ai();
        log.info("AI features {}", config.isEnabled()
                ? "enabled (writing model " + config.model() + ", explain model " + config.explainModel() + ")"
                : "disabled (no ANTHROPIC_API_KEY): rubric grading and basic explanations only");
    }

    public boolean isEnabled() {
        return config.isEnabled();
    }

    public String model() {
        return config.model();
    }

    public String explainModel() {
        return config.explainModel();
    }

    private AnthropicClient client() {
        AnthropicClient c = client;
        if (c == null) {
            synchronized (this) {
                if (client == null) {
                    client = AnthropicOkHttpClient.builder()
                            .apiKey(config.apiKey())
                            .baseUrl(config.baseUrl())
                            .timeout(Duration.ofSeconds(Math.max(1, config.timeoutSeconds())))
                            .maxRetries(1)
                            .build();
                }
                c = client;
            }
        }
        return c;
    }

    /**
     * Plain text completion (writing feedback, 06 §5), using the configured writing model.
     *
     * @return the concatenated text blocks of the reply
     */
    public String complete(String systemPrompt, String userContent, int maxTokens) throws AiUnavailableException {
        requireEnabled();
        MessageCreateParams params = MessageCreateParams.builder()
                .model(config.model())
                .maxTokens(maxTokens)
                .system(systemPrompt)
                .addUserMessage(userContent)
                .build();
        Message response = call(() -> client().messages().create(params));
        StringBuilder text = new StringBuilder();
        response.content().forEach(block -> block.text().ifPresent(t -> text.append(t.text())));
        if (text.isEmpty()) {
            throw new AiUnavailableException("AI service returned no text");
        }
        return text.toString();
    }

    /**
     * Structured output: the reply is constrained to the JSON schema derived from {@code type} and parsed into it.
     */
    public <T> T structured(String model, String systemPrompt, String userContent, Class<T> type, long maxTokens,
                            OutputConfig.Effort effort) throws AiUnavailableException {
        requireEnabled();
        StructuredMessageCreateParams<T> params = MessageCreateParams.builder()
                .model(model)
                .maxTokens(maxTokens)
                .outputConfig(StructuredOutputConfig.<T>builder().format(type).effort(effort).build())
                .system(systemPrompt)
                .addUserMessage(userContent)
                .build();
        StructuredMessage<T> response = call(() -> client().messages().create(params));
        StopReason stop = response.stopReason().orElse(null);
        if (!StopReason.END_TURN.equals(stop)) {
            log.warn("Claude structured call stopped with {}", stop);
            throw new AiUnavailableException("AI reply was not usable");
        }
        try {
            return response.content().stream()
                    .flatMap(block -> block.text().stream())
                    .reduce((earlier, last) -> last)
                    .map(typed -> typed.text())
                    .orElseThrow(() -> new AiUnavailableException("AI service returned no text"));
        } catch (AiUnavailableException e) {
            throw e;
        } catch (RuntimeException e) {
            log.warn("Claude structured reply could not be parsed: {}", e.getClass().getSimpleName());
            throw new AiUnavailableException("AI reply could not be read");
        }
    }

    private void requireEnabled() throws AiUnavailableException {
        if (!isEnabled()) {
            throw new AiUnavailableException("AI feedback is not configured");
        }
    }

    private interface Call<R> {
        R run();
    }

    private static <R> R call(Call<R> call) throws AiUnavailableException {
        try {
            return call.run();
        } catch (RateLimitException e) {
            log.warn("Claude API rate limited");
            throw new AiUnavailableException("AI service is busy, try again later");
        } catch (AnthropicServiceException e) {
            log.warn("Claude API call failed with HTTP {}", e.statusCode());
            throw new AiUnavailableException("AI service error (HTTP " + e.statusCode() + ")");
        } catch (AnthropicIoException e) {
            log.warn("Claude API call failed: {}", e.getClass().getSimpleName());
            throw new AiUnavailableException("AI service timed out or is unreachable");
        } catch (RuntimeException e) {
            log.warn("Claude API call failed: {}", e.getClass().getSimpleName());
            throw new AiUnavailableException("AI service error");
        }
    }
}
