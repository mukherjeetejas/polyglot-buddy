package com.wortweg.explain;

import com.wortweg.ai.AiUnavailableException;
import com.wortweg.ai.ClaudeClient;
import com.wortweg.common.GermanText;
import com.wortweg.config.AppProperties;
import com.wortweg.content.ContentService;
import com.wortweg.content.Exercise;
import org.bson.Document;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Date;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Weekly pre-warm of the explanation cache (09 §3): finds exercise answers that several learners got wrong in
 * the same way and generates their explanation ahead of time, so the next learner gets it instantly. Reads
 * aggregates only; no user id leaves this class. Does nothing without an API key or with a cap of 0.
 */
@Component
public class ExplanationPrewarmer {

    private static final Logger log = LoggerFactory.getLogger(ExplanationPrewarmer.class);
    static final int WINDOW_DAYS = 28;
    static final int MIN_USERS = 3;

    public record Candidate(String exerciseId, String itemId, String given, int users) {
    }

    private final MongoTemplate mongo;
    private final ContentService content;
    private final ExplainService explain;
    private final ExplanationCache cache;
    private final ClaudeClient client;
    private final AppProperties.Ai config;
    private final Clock clock;

    public ExplanationPrewarmer(MongoTemplate mongo, ContentService content, ExplainService explain,
                                ExplanationCache cache, ClaudeClient client, AppProperties props, Clock clock) {
        this.mongo = mongo;
        this.content = content;
        this.explain = explain;
        this.cache = cache;
        this.client = client;
        this.config = props.ai();
        this.clock = clock;
    }

    /** Mondays 03:00 server time. */
    @Scheduled(cron = "${app.ai.prewarm-cron:0 0 3 * * MON}")
    public void scheduled() {
        run();
    }

    /** @return how many explanations were generated */
    public int run() {
        int cap = config.prewarmMaxPerRun();
        if (!client.isEnabled() || cap <= 0) {
            return 0;
        }
        int generated = 0;
        for (Candidate c : candidates()) {
            if (generated >= cap) {
                break;
            }
            Exercise ex = content.snapshot().exercisesById().get(c.exerciseId());
            if (ex == null || ex.writing() != null) {
                continue;
            }
            ExplainService.Subject s;
            try {
                s = explain.exerciseSubject(ex, c.itemId(), c.given());
            } catch (RuntimeException e) {
                continue; // item no longer exists in the current content
            }
            String key = ExplainService.cacheKey(s);
            if (cache.contains(key)) {
                continue;
            }
            try {
                cache.save(key, s, explain.generate(s), client.explainModel());
                generated++;
            } catch (AiUnavailableException e) {
                log.warn("Explanation pre-warm stopped: {}", e.getMessage());
                break;
            }
        }
        log.info("Explanation pre-warm generated {} explanation(s)", generated);
        return generated;
    }

    /** Wrong answers given by at least {@link #MIN_USERS} learners in the window, most common first. */
    public List<Candidate> candidates() {
        Date since = Date.from(clock.instant().minus(Duration.ofDays(WINDOW_DAYS)));
        List<Document> pipeline = List.of(
                new Document("$match", new Document("submittedAt", new Document("$gte", since))
                        .append("type", new Document("$in", List.of("READING", "LISTENING")))),
                new Document("$unwind", "$itemResults"),
                new Document("$match", new Document("itemResults.correct", false)),
                // Spring Data stores the nested ItemResult.id as _id; accept both.
                new Document("$group", new Document("_id", new Document("exerciseId", "$exerciseId")
                        .append("itemId", new Document("$ifNull", List.of("$itemResults._id", "$itemResults.id")))
                        .append("given", "$itemResults.given"))
                        .append("users", new Document("$addToSet", "$userId"))));
        // Merge answers that differ only in case or punctuation, counting distinct users.
        Map<String, Object[]> merged = new LinkedHashMap<>();
        for (Document d : mongo.getCollection("exercise_attempts").aggregate(pipeline)) {
            Document id = d.get("_id", Document.class);
            String given = id.getString("given");
            if (id.get("itemId") == null || given == null || GermanText.normalize(given).isEmpty()) {
                continue;
            }
            String itemId = String.valueOf(id.get("itemId"));
            String k = id.getString("exerciseId") + "|" + itemId + "|" + GermanText.normalize(given);
            Object[] acc = merged.computeIfAbsent(k, x -> new Object[]{id.getString("exerciseId"),
                    itemId, given, new HashSet<String>()});
            @SuppressWarnings("unchecked")
            Set<String> users = (Set<String>) acc[3];
            users.addAll(d.getList("users", String.class, List.of()));
        }
        List<Candidate> out = new ArrayList<>();
        for (Object[] acc : merged.values()) {
            int users = ((Set<?>) acc[3]).size();
            if (users >= MIN_USERS) {
                out.add(new Candidate((String) acc[0], (String) acc[1], (String) acc[2], users));
            }
        }
        out.sort((a, b) -> Integer.compare(b.users(), a.users()));
        return out;
    }
}
