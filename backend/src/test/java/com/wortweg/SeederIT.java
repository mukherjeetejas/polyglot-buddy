package com.wortweg;

import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.wortweg.content.ContentService;
import com.wortweg.content.Level;
import com.wortweg.content.Word;
import com.wortweg.seed.ContentSeeder;
import com.wortweg.support.IntegrationTestBase;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.data.mongodb.core.query.Query;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Seeder: first run seeds, second skips (AC3), changed file re-seeds, stale docs removed, user data survives. */
@ExtendWith(OutputCaptureExtension.class)
class SeederIT extends IntegrationTestBase {

    private static final Path ORIGINAL = Path.of("../content/seed");

    @Autowired
    ContentSeeder seeder;
    @Autowired
    ContentService contentService;

    @TempDir
    Path tmp;

    @AfterEach
    void restore() {
        seeder.seed(ORIGINAL);
    }

    private void copySeed() throws IOException {
        try (Stream<Path> files = Files.walk(ORIGINAL)) {
            for (Path p : files.toList()) {
                Path target = tmp.resolve(ORIGINAL.relativize(p).toString());
                if (Files.isDirectory(p)) {
                    Files.createDirectories(target);
                } else {
                    Files.copy(p, target);
                }
            }
        }
    }

    @Test
    void seedSkipReseedAndUserDataSurvives(CapturedOutput output) throws Exception {
        copySeed();
        for (String c : List.of("words", "exercises", "lessons", "content_meta")) {
            mongo.remove(new Query(), c);
        }

        ContentSeeder.SeedResult first = seeder.seed(tmp);
        assertThat(first.status()).isEqualTo(ContentSeeder.Status.SEEDED);
        assertThat(mongo.getCollection("words").countDocuments()).isEqualTo(450);
        assertThat(mongo.getCollection("exercises").countDocuments()).isEqualTo(180);
        assertThat(mongo.getCollection("lessons").countDocuments()).isEqualTo(100);
        assertThat(mongo.getCollection("words").find(new org.bson.Document("_id", "w-easy-001")).first())
                .as("seed id is stored as _id").isNotNull();

        // user data
        String token = register("seed@example.com", null);
        postOk("/vocab/introduce", token, Map.of("wordIds", List.of("w-easy-001", "w-easy-002")));
        long usersBefore = mongo.getCollection("users").countDocuments();
        long progressBefore = mongo.getCollection("word_progress").countDocuments();

        ContentSeeder.SeedResult second = seeder.seed(tmp);
        assertThat(second.status()).isEqualTo(ContentSeeder.Status.SKIPPED);
        assertThat(output.getOut()).contains("Content up to date (version " + seedVersion() + ")");

        // change one file + plant a stale content doc
        Path easy = tmp.resolve("words/easy.json");
        ArrayNode arr = (ArrayNode) json.readTree(easy.toFile());
        ((ObjectNode) arr.get(0)).put("translation", "hello (changed)");
        json.writeValue(easy.toFile(), arr);
        mongo.save(new Word("w-stale-999", Level.EASY, "x", "Alt", null, "OTHER", null, List.of("alt"), "old",
                List.of(), "/x/", "hint", "e", "e", 1));

        ContentSeeder.SeedResult third = seeder.seed(tmp);
        assertThat(third.status()).isEqualTo(ContentSeeder.Status.SEEDED);
        assertThat(third.checksum()).isNotEqualTo(first.checksum());
        assertThat(mongo.findById("w-stale-999", Word.class)).as("stale content removed").isNull();
        assertThat(getOk("/content/words/w-easy-001", null).get("translation").asText())
                .as("cache evicted after re-seed").isEqualTo("hello (changed)");

        assertThat(mongo.getCollection("users").countDocuments()).isEqualTo(usersBefore);
        assertThat(mongo.getCollection("word_progress").countDocuments()).isEqualTo(progressBefore);
        assertThat(getOk("/vocab/progress?status=LEARNING", token)).hasSize(2);
    }

    @Test
    void missingSeedPathFailsFast() {
        assertThatThrownBy(() -> seeder.seed(tmp.resolve("does-not-exist")))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Content seed path not found");
    }

    @Test
    void invalidSeedFailsBeforeWriting() throws Exception {
        copySeed();
        Path lessons = tmp.resolve("lessons/lessons-001-030.json");
        ArrayNode arr = (ArrayNode) json.readTree(lessons.toFile());
        ((ArrayNode) arr.get(0).get("newWordIds")).add("w-easy-999");
        json.writeValue(lessons.toFile(), arr);
        assertThatThrownBy(() -> seeder.seed(tmp))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("unknown word w-easy-999");
        assertThat(mongo.getCollection("words").countDocuments()).isEqualTo(450);
    }
}
