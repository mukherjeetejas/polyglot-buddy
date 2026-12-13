package com.wortweg.content;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.stereotype.Component;

/** Loads all content from MongoDB once; the result is cached (Caffeine cache {@code content}). */
@Component
public class ContentLoader {

    public static final String CACHE = "content";
    private static final Logger log = LoggerFactory.getLogger(ContentLoader.class);

    private final MongoTemplate mongo;

    public ContentLoader(MongoTemplate mongo) {
        this.mongo = mongo;
    }

    @Cacheable(cacheNames = CACHE, key = "'snapshot'", sync = true)
    public ContentSnapshot load() {
        ContentMeta meta = mongo.findById(ContentMeta.ID, ContentMeta.class);
        ContentSnapshot snapshot = new ContentSnapshot(
                meta == null ? null : meta.version(),
                mongo.findAll(Word.class),
                mongo.findAll(Exercise.class),
                mongo.findAll(Lesson.class));
        log.debug("Loaded content snapshot version {} ({} words, {} exercises, {} lessons)",
                snapshot.version(), snapshot.counts().words(), snapshot.counts().exercises(), snapshot.counts().lessons());
        return snapshot;
    }
}
