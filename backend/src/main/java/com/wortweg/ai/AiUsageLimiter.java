package com.wortweg.ai;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Objects;

/**
 * Per-user daily budget for AI calls ({@code ai_usage}, 09 §4). One document per (userId, feature, local day);
 * the unique index makes {@link #tryAcquire} atomic: when the counter is at the limit the upsert collides.
 */
@Component
public class AiUsageLimiter {

    public static final String COLLECTION = "ai_usage";

    private final MongoTemplate mongo;
    private final Clock clock;

    public AiUsageLimiter(MongoTemplate mongo, Clock clock) {
        this.mongo = mongo;
        this.clock = clock;
    }

    public String today(String timezone) {
        ZoneId zone;
        try {
            zone = ZoneId.of(timezone == null || timezone.isBlank() ? "UTC" : timezone);
        } catch (RuntimeException e) {
            zone = ZoneId.of("UTC");
        }
        return LocalDate.ofInstant(clock.instant(), zone).toString();
    }

    /** Counts one call if the user is under {@code limit} today. */
    public boolean tryAcquire(String userId, String feature, String day, int limit) {
        Objects.requireNonNull(userId, "userId");
        if (limit <= 0) {
            return false;
        }
        Query q = Query.query(Criteria.where("userId").is(userId).and("feature").is(feature).and("day").is(day)
                .and("count").lt(limit));
        Update u = new Update().inc("count", 1).set("updatedAt", Instant.now(clock));
        try {
            mongo.findAndModify(q, u, FindAndModifyOptions.options().upsert(true).returnNew(true),
                    org.bson.Document.class, COLLECTION);
            return true;
        } catch (DuplicateKeyException e) {
            return false; // the day's document exists with count >= limit
        }
    }

    public int used(String userId, String feature, String day) {
        Objects.requireNonNull(userId, "userId");
        org.bson.Document d = mongo.findOne(
                Query.query(Criteria.where("userId").is(userId).and("feature").is(feature).and("day").is(day)),
                org.bson.Document.class, COLLECTION);
        return d == null ? 0 : ((Number) d.getOrDefault("count", 0)).intValue();
    }
}
