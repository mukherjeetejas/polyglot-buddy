package com.wortweg;

import com.fasterxml.jackson.databind.JsonNode;
import com.wortweg.support.IntegrationTestBase;
import org.junit.jupiter.api.Test;

import java.util.HashMap;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Auth flow, /me, settings, errors and the login rate limit. */
class AuthIT extends IntegrationTestBase {

    @Test
    void registerLoginMe() throws Exception {
        JsonNode reg = call(post("/auth/register"), null,
                Map.of("email", "Anna@Example.com", "password", "password123", "displayName", "Anna"), status().isCreated());
        assertThat(reg.get("token").asText()).isNotBlank();
        JsonNode user = reg.get("user");
        assertThat(user.get("email").asText()).isEqualTo("anna@example.com");
        assertThat(user.get("displayName").asText()).isEqualTo("Anna");
        assertThat(user.get("createdAt").asText()).isEqualTo("2026-12-14T06:00:00Z");
        JsonNode settings = user.get("settings");
        assertThat(settings.get("timezone").asText()).isEqualTo("Asia/Kolkata");
        assertThat(settings.get("speechRate").asDouble()).isEqualTo(0.9);
        assertThat(settings.get("voiceName").isNull()).isTrue();
        assertThat(settings.get("theme").asText()).isEqualTo("system");
        assertThat(user.has("passwordHash")).isFalse();

        JsonNode login = postOk("/auth/login", null, Map.of("email", "anna@example.com", "password", "password123"));
        String token = login.get("token").asText();
        JsonNode me = getOk("/me", token);
        assertThat(me.get("id").asText()).isEqualTo(user.get("id").asText());
    }

    @Test
    void errorsUseTheContractFormat() throws Exception {
        register("dup@example.com", "Europe/Berlin");
        JsonNode dup = call(post("/auth/register"), null,
                Map.of("email", "DUP@example.com", "password", "password123", "displayName", "X"), status().isConflict());
        assertThat(dup.get("error").asText()).isEqualTo("EMAIL_TAKEN");
        assertThat(dup.get("status").asInt()).isEqualTo(409);
        assertThat(dup.get("path").asText()).endsWith("/auth/register");
        assertThat(dup.get("timestamp").asText()).isNotBlank();

        JsonNode invalid = call(post("/auth/register"), null,
                Map.of("email", "not-an-email", "password", "short", "displayName", "X"), status().isBadRequest());
        assertThat(invalid.get("error").asText()).isEqualTo("VALIDATION_FAILED");
        assertThat(invalid.get("fieldErrors").get("email").asText()).isEqualTo("must be a valid email");
        assertThat(invalid.get("fieldErrors").has("password")).isTrue();

        JsonNode badTz = call(post("/auth/register"), null,
                Map.of("email", "tz@example.com", "password", "password123", "displayName", "X", "timezone", "Mars/Base"),
                status().isBadRequest());
        assertThat(badTz.get("fieldErrors").has("timezone")).isTrue();

        JsonNode wrong = call(post("/auth/login"), null, Map.of("email", "dup@example.com", "password", "nope-nope"),
                status().isUnauthorized());
        assertThat(wrong.get("error").asText()).isEqualTo("UNAUTHORIZED");

        JsonNode noToken = call(get("/me"), null, null, status().isUnauthorized());
        assertThat(noToken.get("error").asText()).isEqualTo("UNAUTHORIZED");
        assertThat(noToken.get("path").asText()).endsWith("/me");
        call(get("/me"), "garbage.token.here", null, status().isUnauthorized());

        JsonNode notFound = call(get("/content/words/w-nope"), null, null, status().isNotFound());
        assertThat(notFound.get("error").asText()).isEqualTo("NOT_FOUND");
    }

    @Test
    void patchSettingsIsPartial() throws Exception {
        String token = register("s@example.com", "Europe/Berlin");
        JsonNode u = patchOk("/me/settings", token, Map.of("speechRate", 1.1, "theme", "dark"));
        assertThat(u.at("/settings/speechRate").asDouble()).isEqualTo(1.1);
        assertThat(u.at("/settings/theme").asText()).isEqualTo("dark");
        assertThat(u.at("/settings/timezone").asText()).isEqualTo("Europe/Berlin");
        assertThat(u.at("/settings/reminderTime").asText()).isEqualTo("20:00");

        Map<String, Object> nulls = new HashMap<>();
        nulls.put("reminderTime", null);
        nulls.put("voiceName", "Google Deutsch");
        JsonNode u2 = patchOk("/me/settings", token, nulls);
        assertThat(u2.at("/settings/reminderTime").isNull()).isTrue();
        assertThat(u2.at("/settings/voiceName").asText()).isEqualTo("Google Deutsch");
        assertThat(u2.at("/settings/theme").asText()).isEqualTo("dark");

        call(patch("/me/settings"), token, Map.of("speechRate", 3.0), status().isBadRequest());
        call(patch("/me/settings"), token, Map.of("timezone", "Nowhere/City"), status().isBadRequest());
        call(patch("/me/settings"), token, Map.of("theme", "pink"), status().isBadRequest());
        call(patch("/me/settings"), token, Map.of("reminderTime", "25:99"), status().isBadRequest());
        assertThat(getOk("/me", token).at("/settings/speechRate").asDouble()).isEqualTo(1.1);
    }

    @Test
    void loginIsRateLimitedPerIp() throws Exception {
        register("rl@example.com", null);
        Map<String, String> body = Map.of("email", "rl@example.com", "password", "password123");
        for (int i = 0; i < 10; i++) {
            call(post("/auth/login").with(r -> {
                r.setRemoteAddr("10.1.1.1");
                return r;
            }), null, body, status().isOk());
        }
        JsonNode limited = call(post("/auth/login").with(r -> {
            r.setRemoteAddr("10.1.1.1");
            return r;
        }), null, body, status().isTooManyRequests());
        assertThat(limited.get("error").asText()).isEqualTo("RATE_LIMITED");
        // another IP is fine; and after a minute the first one is too
        call(post("/auth/login").with(r -> {
            r.setRemoteAddr("10.1.1.2");
            return r;
        }), null, body, status().isOk());
        clock.advance(java.time.Duration.ofSeconds(61));
        call(post("/auth/login").with(r -> {
            r.setRemoteAddr("10.1.1.1");
            return r;
        }), null, body, status().isOk());
    }

    @Test
    void expiredTokenIsRejected() throws Exception {
        String token = register("exp@example.com", null);
        getOk("/me", token);
        clock.advance(java.time.Duration.ofDays(8));
        call(get("/me"), token, null, status().isUnauthorized());
    }
}
