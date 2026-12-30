package com.wortweg.support;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.wortweg.security.LoginRateLimiter;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.ResultMatcher;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Random;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Shared Spring context for all integration tests (one MongoDB, seeded once, fixed clock). */
@SpringBootTest(properties = {
        "app.ai.api-key=",
        "app.seed.path=../content/seed",
        "app.jwt.secret=integration-test-secret-integration-test-secret-0123456789"})
@AutoConfigureMockMvc
@Import(IntegrationTestBase.TestBeans.class)
public abstract class IntegrationTestBase {

    public static final Instant T0 = Instant.parse("2026-12-14T06:00:00Z"); // 11:30 in Asia/Kolkata
    public static final List<String> USER_COLLECTIONS = List.of(
            "users", "word_progress", "exercise_attempts", "lesson_progress", "user_stats", "activity_days");
    /** AI collections (spec 09): reset per test too. */
    public static final List<String> AI_COLLECTIONS = List.of("ai_usage", "ai_explanations");

    @TestConfiguration
    public static class TestBeans {
        @Bean
        @Primary
        public MutableClock testClock() {
            return new MutableClock(T0);
        }

        @Bean
        @Primary
        public Random testRandom() {
            return new Random(42);
        }
    }

    @DynamicPropertySource
    static void mongo(DynamicPropertyRegistry registry) {
        registry.add("spring.data.mongodb.uri", MongoTestSupport::uri);
    }

    @Autowired
    protected MockMvc mvc;
    @Autowired
    protected MutableClock clock;
    @Autowired
    protected MongoTemplate mongo;
    @Autowired
    protected ObjectMapper json;
    @Autowired
    protected LoginRateLimiter rateLimiter;
    @Autowired
    protected Clock injectedClock;

    /** The content version from the real seed manifest (so tests don't break when content-agent bumps it). */
    protected String seedVersion() {
        try {
            return json.readTree(new java.io.File("../content/seed/manifest.json")).get("version").asText();
        } catch (java.io.IOException e) {
            throw new IllegalStateException(e);
        }
    }

    @BeforeEach
    void resetUserData() {
        clock.set(T0);
        rateLimiter.reset();
        for (String c : USER_COLLECTIONS) {
            mongo.remove(new Query(), c);
        }
        for (String c : AI_COLLECTIONS) {
            mongo.remove(new Query(), c);
        }
    }

    protected String register(String email, String timezone) throws Exception {
        Map<String, Object> body = timezone == null
                ? Map.of("email", email, "password", "password123", "displayName", "Tester")
                : Map.of("email", email, "password", "password123", "displayName", "Tester", "timezone", timezone);
        JsonNode res = call(post("/auth/register"), null, body, status().isCreated());
        return res.get("token").asText();
    }

    protected JsonNode call(MockHttpServletRequestBuilder req, String token, Object body, ResultMatcher expect)
            throws Exception {
        if (token != null) {
            req.header("Authorization", "Bearer " + token);
        }
        if (body != null) {
            req.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsBytes(body));
        }
        MvcResult r = mvc.perform(req).andExpect(expect).andReturn();
        String s = r.getResponse().getContentAsString(StandardCharsets.UTF_8);
        return s.isBlank() ? null : json.readTree(s);
    }

    protected JsonNode getOk(String path, String token) throws Exception {
        return call(get(path), token, null, status().isOk());
    }

    protected JsonNode postOk(String path, String token, Object body) throws Exception {
        return call(post(path), token, body == null ? Map.of() : body, status().isOk());
    }

    protected JsonNode patchOk(String path, String token, Object body) throws Exception {
        return call(patch(path), token, body, status().isOk());
    }
}
