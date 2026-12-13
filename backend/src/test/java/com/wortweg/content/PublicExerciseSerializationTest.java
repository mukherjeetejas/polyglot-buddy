package com.wortweg.content;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.json.JsonMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import com.wortweg.content.dto.ExercisePublic;
import org.junit.jupiter.api.Test;

import java.io.File;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

import static org.assertj.core.api.Assertions.assertThat;

/** AC4 / must-have 3: no public exercise response contains an answer key. */
class PublicExerciseSerializationTest {

    private static final Set<String> FORBIDDEN = Set.of("answerIndex", "acceptedAnswers", "explanation", "passageEn",
            "modelAnswerDe", "answer");
    private static final File SEED = new File("../content/seed");

    private final ObjectMapper json = JsonMapper.builder()
            .disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
            .addModule(new JavaTimeModule())
            .build();

    @Test
    void everySeedExerciseSerializesWithoutAnswerKeys() throws Exception {
        List<Word> words = new ArrayList<>();
        for (String f : List.of("easy", "medium", "hard")) {
            words.addAll(json.readValue(new File(SEED, "words/" + f + ".json"), new TypeReference<List<Word>>() { }));
        }
        Map<String, Word> byId = words.stream().collect(Collectors.toMap(Word::id, Function.identity()));
        List<Exercise> exercises = new ArrayList<>();
        for (String t : List.of("reading", "writing", "listening")) {
            for (String l : List.of("easy", "medium", "hard")) {
                exercises.addAll(json.readValue(new File(SEED, "exercises/" + t + "-" + l + ".json"),
                        new TypeReference<List<Exercise>>() { }));
            }
        }
        assertThat(exercises).hasSize(180);
        for (Exercise e : exercises) {
            JsonNode tree = json.readTree(json.writeValueAsString(ExercisePublic.of(e, byId)));
            List<String> keys = new ArrayList<>();
            collectKeys(tree, keys);
            assertThat(keys).as("keys of " + e.id()).doesNotContainAnyElementsOf(FORBIDDEN);
            int payloads = (tree.has("reading") ? 1 : 0) + (tree.has("listening") ? 1 : 0) + (tree.has("writing") ? 1 : 0);
            assertThat(payloads).as(e.id() + " has exactly one payload").isEqualTo(1);
            if (e.writing() != null) {
                assertThat(tree.at("/writing/requiredWords")).hasSize(e.writing().requiredWordIds().size());
            }
        }
    }

    private static void collectKeys(JsonNode node, List<String> out) {
        if (node.isObject()) {
            Iterator<Map.Entry<String, JsonNode>> it = node.fields();
            while (it.hasNext()) {
                Map.Entry<String, JsonNode> e = it.next();
                out.add(e.getKey());
                collectKeys(e.getValue(), out);
            }
        } else if (node.isArray()) {
            node.forEach(n -> collectKeys(n, out));
        }
    }
}
