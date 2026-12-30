package com.wortweg.config;

import org.bson.Document;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.index.CompoundIndexDefinition;
import org.springframework.data.mongodb.core.index.Index;
import org.springframework.data.mongodb.core.index.IndexOperations;
import org.springframework.data.mongodb.core.index.TextIndexDefinition;
import org.springframework.stereotype.Component;

/**
 * Creates the indexes from 03-data-model.md at startup (before seeding). Idempotent.
 */
@Component
@Order(0)
public class MongoIndexInitializer implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(MongoIndexInitializer.class);

    private final MongoTemplate mongo;

    public MongoIndexInitializer(MongoTemplate mongo) {
        this.mongo = mongo;
    }

    @Override
    public void run(ApplicationArguments args) {
        ensureIndexes();
    }

    public void ensureIndexes() {
        // Content
        IndexOperations words = mongo.indexOps("words");
        words.ensureIndex(new Index().on("level", Sort.Direction.ASC).named("level_1"));
        words.ensureIndex(new Index().on("theme", Sort.Direction.ASC).named("theme_1"));
        words.ensureIndex(new TextIndexDefinition.TextIndexDefinitionBuilder()
                .onField("lemma").onField("translation").named("lemma_translation_text").build());

        mongo.indexOps("exercises").ensureIndex(
                new CompoundIndexDefinition(new Document("type", 1).append("level", 1)).named("type_1_level_1"));

        mongo.indexOps("lessons").ensureIndex(new Index().on("day", Sort.Direction.ASC).unique().named("day_1"));

        // User data
        mongo.indexOps("users").ensureIndex(new Index().on("email", Sort.Direction.ASC).unique().named("email_1"));

        IndexOperations progress = mongo.indexOps("word_progress");
        progress.ensureIndex(new CompoundIndexDefinition(new Document("userId", 1).append("wordId", 1))
                .unique().named("userId_1_wordId_1"));
        progress.ensureIndex(new CompoundIndexDefinition(new Document("userId", 1).append("dueAt", 1))
                .named("userId_1_dueAt_1"));
        progress.ensureIndex(new CompoundIndexDefinition(new Document("userId", 1).append("recentAccuracy", 1))
                .named("userId_1_recentAccuracy_1"));

        IndexOperations attempts = mongo.indexOps("exercise_attempts");
        attempts.ensureIndex(new CompoundIndexDefinition(
                new Document("userId", 1).append("exerciseId", 1).append("submittedAt", -1))
                .named("userId_1_exerciseId_1_submittedAt_-1"));
        attempts.ensureIndex(new CompoundIndexDefinition(new Document("userId", 1).append("submittedAt", -1))
                .named("userId_1_submittedAt_-1"));

        mongo.indexOps("lesson_progress").ensureIndex(
                new CompoundIndexDefinition(new Document("userId", 1).append("day", 1)).unique().named("userId_1_day_1"));

        mongo.indexOps("activity_days").ensureIndex(
                new CompoundIndexDefinition(new Document("userId", 1).append("date", 1)).unique().named("userId_1_date_1"));

        // AI (09 §4): shared explanation cache has no user fields; usage counters are per user and day.
        mongo.indexOps("ai_usage").ensureIndex(new CompoundIndexDefinition(
                new Document("userId", 1).append("feature", 1).append("day", 1)).unique()
                .named("userId_1_feature_1_day_1"));
        mongo.indexOps("ai_explanations").ensureIndex(new CompoundIndexDefinition(
                new Document("kind", 1).append("ref", 1)).named("kind_1_ref_1"));

        log.info("MongoDB indexes ensured");
    }
}
