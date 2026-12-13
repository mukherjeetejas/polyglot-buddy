package com.wortweg.stats;

import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Objects;
import java.util.Optional;

/** {@code user_stats} and {@code activity_days}. Every method is scoped by userId. */
@Repository
public class StatsRepository {

    private final MongoTemplate mongo;

    public StatsRepository(MongoTemplate mongo) {
        this.mongo = mongo;
    }

    public Optional<UserStats> findStats(String userId) {
        Objects.requireNonNull(userId, "userId");
        return Optional.ofNullable(mongo.findById(userId, UserStats.class));
    }

    public UserStats saveStats(String userId, UserStats stats) {
        if (!userId.equals(stats.getId())) {
            throw new IllegalArgumentException("Stats do not belong to the user");
        }
        return mongo.save(stats);
    }

    public Optional<ActivityDay> findDay(String userId, String date) {
        Objects.requireNonNull(userId, "userId");
        return Optional.ofNullable(mongo.findOne(
                Query.query(Criteria.where("userId").is(userId).and("date").is(date)), ActivityDay.class));
    }

    /** Inclusive range of local dates (YYYY-MM-DD sorts lexicographically). */
    public List<ActivityDay> findDays(String userId, String fromDate, String toDate) {
        Objects.requireNonNull(userId, "userId");
        Query q = Query.query(Criteria.where("userId").is(userId).and("date").gte(fromDate).lte(toDate))
                .with(Sort.by("date"));
        return mongo.find(q, ActivityDay.class);
    }

    public ActivityDay saveDay(String userId, ActivityDay day) {
        if (!userId.equals(day.getUserId())) {
            throw new IllegalArgumentException("Activity does not belong to the user");
        }
        return mongo.save(day);
    }
}
