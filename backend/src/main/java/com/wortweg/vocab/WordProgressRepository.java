package com.wortweg.vocab;

import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Objects;
import java.util.Optional;

/** {@code word_progress}. Every method is scoped by userId. */
@Repository
public class WordProgressRepository {

    private final MongoTemplate mongo;

    public WordProgressRepository(MongoTemplate mongo) {
        this.mongo = mongo;
    }

    private static Criteria user(String userId) {
        Objects.requireNonNull(userId, "userId");
        return Criteria.where("userId").is(userId);
    }

    public Optional<WordProgress> find(String userId, String wordId) {
        return Optional.ofNullable(mongo.findOne(Query.query(user(userId).and("wordId").is(wordId)), WordProgress.class));
    }

    public List<WordProgress> findAll(String userId) {
        return mongo.find(Query.query(user(userId)), WordProgress.class);
    }

    public List<WordProgress> findByWordIds(String userId, Collection<String> wordIds) {
        return mongo.find(Query.query(user(userId).and("wordId").in(wordIds)), WordProgress.class);
    }

    public long countDue(String userId, Instant now) {
        return mongo.count(Query.query(user(userId).and("dueAt").lte(now)), WordProgress.class);
    }

    public long count(String userId) {
        return mongo.count(Query.query(user(userId)), WordProgress.class);
    }

    public WordProgress save(String userId, WordProgress progress) {
        if (!userId.equals(progress.getUserId())) {
            throw new IllegalArgumentException("Progress does not belong to the user");
        }
        return mongo.save(progress);
    }

    public void insertAll(String userId, List<WordProgress> list) {
        for (WordProgress p : list) {
            if (!userId.equals(p.getUserId())) {
                throw new IllegalArgumentException("Progress does not belong to the user");
            }
        }
        if (!list.isEmpty()) {
            mongo.insertAll(list);
        }
    }
}
