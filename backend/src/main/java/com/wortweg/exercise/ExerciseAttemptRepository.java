package com.wortweg.exercise;

import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Objects;
import java.util.Optional;

/** {@code exercise_attempts}. Every method is scoped by userId. */
@Repository
public class ExerciseAttemptRepository {

    private final MongoTemplate mongo;

    public ExerciseAttemptRepository(MongoTemplate mongo) {
        this.mongo = mongo;
    }

    private static Criteria user(String userId) {
        Objects.requireNonNull(userId, "userId");
        return Criteria.where("userId").is(userId);
    }

    public ExerciseAttempt insert(String userId, ExerciseAttempt attempt) {
        if (!userId.equals(attempt.getUserId())) {
            throw new IllegalArgumentException("Attempt does not belong to the user");
        }
        return mongo.insert(attempt);
    }

    /** One attempt by id, only if it belongs to the user. */
    public Optional<ExerciseAttempt> findOne(String userId, String attemptId) {
        return Optional.ofNullable(mongo.findOne(Query.query(user(userId).and("_id").is(attemptId)), ExerciseAttempt.class));
    }

    public List<ExerciseAttempt> findRecent(String userId, String exerciseId, int limit) {
        Query q = Query.query(user(userId).and("exerciseId").is(exerciseId))
                .with(Sort.by(Sort.Direction.DESC, "submittedAt")).limit(limit);
        return mongo.find(q, ExerciseAttempt.class);
    }

    /** Highest score; ties → earliest. */
    public Optional<ExerciseAttempt> findBest(String userId, String exerciseId) {
        Query q = Query.query(user(userId).and("exerciseId").is(exerciseId))
                .with(Sort.by(Sort.Order.desc("score"), Sort.Order.asc("submittedAt"))).limit(1);
        q.fields().include("score", "submittedAt", "exerciseId", "userId", "passed");
        return Optional.ofNullable(mongo.findOne(q, ExerciseAttempt.class));
    }

    public boolean anyPassed(String userId, String exerciseId) {
        return mongo.exists(Query.query(user(userId).and("exerciseId").is(exerciseId).and("passed").is(true)),
                ExerciseAttempt.class);
    }

    /** Light projection of all the user's attempts (for progress lists and REVIEW resolution). */
    public List<ExerciseAttempt> findAllSummaries(String userId) {
        Query q = Query.query(user(userId)).with(Sort.by(Sort.Direction.ASC, "submittedAt"));
        q.fields().include("exerciseId", "type", "level", "score", "passed", "submittedAt", "lessonDay", "userId");
        return mongo.find(q, ExerciseAttempt.class);
    }

    /** Best score among attempts at/after {@code since} (lesson runs). */
    public Optional<Integer> bestScoreSince(String userId, String exerciseId, Instant since) {
        Query q = Query.query(user(userId).and("exerciseId").is(exerciseId).and("submittedAt").gte(since))
                .with(Sort.by(Sort.Direction.DESC, "score")).limit(1);
        q.fields().include("score");
        return Optional.ofNullable(mongo.findOne(q, ExerciseAttempt.class)).map(ExerciseAttempt::getScore);
    }
}
