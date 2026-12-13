package com.wortweg.lesson;

import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Objects;
import java.util.Optional;

/** {@code lesson_progress}. Every method is scoped by userId. */
@Repository
public class LessonProgressRepository {

    private final MongoTemplate mongo;

    public LessonProgressRepository(MongoTemplate mongo) {
        this.mongo = mongo;
    }

    private static Criteria user(String userId) {
        Objects.requireNonNull(userId, "userId");
        return Criteria.where("userId").is(userId);
    }

    public Optional<LessonProgress> find(String userId, int day) {
        return Optional.ofNullable(mongo.findOne(Query.query(user(userId).and("day").is(day)), LessonProgress.class));
    }

    public List<LessonProgress> findAll(String userId) {
        return mongo.find(Query.query(user(userId)).with(Sort.by("day")), LessonProgress.class);
    }

    public long countCompleted(String userId) {
        return mongo.count(Query.query(user(userId).and("status").is(LessonProgress.Status.COMPLETED)), LessonProgress.class);
    }

    public LessonProgress save(String userId, LessonProgress progress) {
        if (!userId.equals(progress.getUserId())) {
            throw new IllegalArgumentException("Lesson progress does not belong to the user");
        }
        return mongo.save(progress);
    }
}
