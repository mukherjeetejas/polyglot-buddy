package com.wortweg.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

import java.util.Arrays;
import java.util.List;

/**
 * Typed view of the {@code app.*} configuration (see 02-architecture.md, "Config").
 */
@ConfigurationProperties(prefix = "app")
public record AppProperties(
        @DefaultValue Seed seed,
        @DefaultValue Jwt jwt,
        @DefaultValue Cors cors,
        @DefaultValue Ai ai,
        @DefaultValue RateLimit rateLimit) {

    /** Development-only JWT secret. A warning is logged on startup when it is in use. */
    public static final String DEV_JWT_SECRET = "wortweg-dev-only-jwt-secret-change-me-0123456789abcdef";

    public record Seed(@DefaultValue("../content/seed") String path) {
    }

    public record Jwt(String secret, @DefaultValue("7") int ttlDays) {
        public String effectiveSecret() {
            return secret == null || secret.isBlank() ? DEV_JWT_SECRET : secret;
        }

        public boolean usingDefaultSecret() {
            return secret == null || secret.isBlank() || DEV_JWT_SECRET.equals(secret);
        }
    }

    public record Cors(@DefaultValue("http://localhost:5173") String origins) {
        public List<String> originList() {
            return Arrays.stream(origins.split(","))
                    .map(String::trim)
                    .filter(s -> !s.isEmpty())
                    .toList();
        }
    }

    /**
     * @param enabled null/blank means "auto": enabled only if an API key is present.
     */
    public record Ai(String enabled,
                     String apiKey,
                     @DefaultValue("claude-sonnet-5-5") String model,
                     @DefaultValue("30") int timeoutSeconds,
                     @DefaultValue("https://api.anthropic.com") String baseUrl) {

        public boolean hasKey() {
            return apiKey != null && !apiKey.isBlank();
        }

        public boolean isEnabled() {
            if (!hasKey()) {
                return false;
            }
            return enabled == null || enabled.isBlank() || Boolean.parseBoolean(enabled.trim());
        }

        @Override
        public String toString() {
            // Never print the key.
            return "Ai[enabled=" + isEnabled() + ", model=" + model + ", timeoutSeconds=" + timeoutSeconds + "]";
        }
    }

    public record RateLimit(@DefaultValue("10") int loginPerMinute) {
    }
}
