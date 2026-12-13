package com.wortweg.seed;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.json.JsonMapper;
import com.wortweg.config.AppProperties;
import com.wortweg.content.ContentMeta;
import com.wortweg.content.ContentService;
import com.wortweg.content.Exercise;
import com.wortweg.content.Lesson;
import com.wortweg.content.Word;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.data.mongodb.core.BulkOperations;
import org.springframework.data.mongodb.core.FindAndReplaceOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Clock;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;

/**
 * Seeds the content collections from {@code app.seed.path} (02-architecture.md, "Content flow").
 * <ul>
 *   <li>SHA-256 over the manifest and all listed files; skip if equal to {@code content_meta.checksum}.</li>
 *   <li>Otherwise validate, upsert by id ({@code id} → {@code _id}), delete stale content docs, update meta, evict caches.</li>
 *   <li>Never touches user collections.</li>
 * </ul>
 */
@Component
@Order(10)
public class ContentSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(ContentSeeder.class);

    /** The only collections this class may write. */
    static final Set<String> CONTENT_COLLECTIONS = Set.of("words", "exercises", "lessons", "content_meta");

    private final MongoTemplate mongo;
    private final ContentService contentService;
    private final AppProperties props;
    private final Clock clock;
    private final ObjectMapper json = JsonMapper.builder()
            .disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
            .build();

    public ContentSeeder(MongoTemplate mongo, ContentService contentService, AppProperties props, Clock clock) {
        this.mongo = mongo;
        this.contentService = contentService;
        this.props = props;
        this.clock = clock;
    }

    public enum Status { SEEDED, SKIPPED }

    public record SeedResult(Status status, String version, ContentMeta.Counts counts, String checksum) {
    }

    record Manifest(String version, String language, String generatedAt, List<String> files,
                    Map<String, Integer> counts) {
    }

    @Override
    public void run(ApplicationArguments args) {
        seed(Path.of(props.seed().path()));
    }

    public synchronized SeedResult seed(Path seedDir) {
        Path dir = seedDir.toAbsolutePath().normalize();
        Path manifestPath = dir.resolve("manifest.json");
        if (!Files.isDirectory(dir) || !Files.isRegularFile(manifestPath)) {
            throw new IllegalStateException("Content seed path not found: " + dir
                    + " (expected manifest.json there). Set app.seed.path / SEED_PATH to the content/seed folder "
                    + "(default ../content/seed when started from backend/).");
        }
        try {
            byte[] manifestBytes = Files.readAllBytes(manifestPath);
            Manifest manifest = json.readValue(manifestBytes, Manifest.class);
            if (manifest.files() == null || manifest.files().isEmpty()) {
                throw new IllegalStateException("manifest.json lists no files: " + manifestPath);
            }
            String checksum = checksum(dir, manifestBytes, manifest.files());

            ContentMeta current = mongo.findById(ContentMeta.ID, ContentMeta.class);
            if (current != null && checksum.equals(current.checksum()) && countsMatch(current.counts())) {
                log.info("Content up to date (version {})", current.version());
                return new SeedResult(Status.SKIPPED, current.version(), current.counts(), checksum);
            }

            List<Word> words = new ArrayList<>();
            List<Exercise> exercises = new ArrayList<>();
            List<Lesson> lessons = new ArrayList<>();
            for (String file : manifest.files()) {
                Path p = resolveInside(dir, file);
                if (file.startsWith("words/")) {
                    words.addAll(json.readValue(p.toFile(), new TypeReference<List<Word>>() { }));
                } else if (file.startsWith("exercises/")) {
                    exercises.addAll(json.readValue(p.toFile(), new TypeReference<List<Exercise>>() { }));
                } else if (file.startsWith("lessons/")) {
                    lessons.addAll(json.readValue(p.toFile(), new TypeReference<List<Lesson>>() { }));
                } else {
                    throw new IllegalStateException("Unknown seed file type in manifest: " + file);
                }
            }
            SeedValidator.validate(manifest.counts(), words, exercises, lessons);

            upsertAll(Word.class, words, Word::id);
            upsertAll(Exercise.class, exercises, Exercise::id);
            upsertAll(Lesson.class, lessons, Lesson::id);

            ContentMeta.Counts counts = new ContentMeta.Counts(words.size(), exercises.size(), lessons.size());
            mongo.save(new ContentMeta(ContentMeta.ID, manifest.version(), checksum, clock.instant(), counts));
            contentService.evictCaches();
            log.info("Seeded content version {}: {} words, {} exercises, {} lessons",
                    manifest.version(), counts.words(), counts.exercises(), counts.lessons());
            return new SeedResult(Status.SEEDED, manifest.version(), counts, checksum);
        } catch (IOException e) {
            throw new IllegalStateException("Failed to read content seed files from " + dir + ": " + e.getMessage(), e);
        }
    }

    private boolean countsMatch(ContentMeta.Counts counts) {
        if (counts == null) {
            return false;
        }
        return mongo.getCollection("words").countDocuments() == counts.words()
                && mongo.getCollection("exercises").countDocuments() == counts.exercises()
                && mongo.getCollection("lessons").countDocuments() == counts.lessons();
    }

    private <T> void upsertAll(Class<T> type, List<T> docs, Function<T, String> id) {
        String collection = mongo.getCollectionName(type);
        if (!CONTENT_COLLECTIONS.contains(collection)) {
            throw new IllegalStateException("Seeder refused to write non-content collection " + collection);
        }
        if (!docs.isEmpty()) {
            BulkOperations bulk = mongo.bulkOps(BulkOperations.BulkMode.UNORDERED, type);
            for (T doc : docs) {
                bulk.replaceOne(Query.query(Criteria.where("_id").is(id.apply(doc))), doc,
                        FindAndReplaceOptions.options().upsert());
            }
            bulk.execute();
        }
        Set<String> ids = new HashSet<>();
        docs.forEach(d -> ids.add(id.apply(d)));
        long removed = mongo.remove(Query.query(Criteria.where("_id").nin(ids)), type).getDeletedCount();
        if (removed > 0) {
            log.info("Removed {} stale {} documents", removed, collection);
        }
    }

    private static Path resolveInside(Path dir, String file) {
        Path p = dir.resolve(file).normalize();
        if (!p.startsWith(dir)) {
            throw new IllegalStateException("Seed file outside seed path: " + file);
        }
        if (!Files.isRegularFile(p)) {
            throw new IllegalStateException("Seed file listed in manifest.json is missing: " + p);
        }
        return p;
    }

    /** SHA-256 over manifest bytes and, for each listed file in order, its relative path and bytes. */
    static String checksum(Path dir, byte[] manifestBytes, List<String> files) throws IOException {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            md.update(manifestBytes);
            for (String file : files) {
                md.update((byte) 0);
                md.update(file.getBytes(StandardCharsets.UTF_8));
                md.update((byte) 0);
                md.update(Files.readAllBytes(resolveInside(dir, file)));
            }
            return HexFormat.of().formatHex(md.digest());
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
