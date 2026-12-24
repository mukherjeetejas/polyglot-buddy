package com.wortweg.exercise;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.json.JsonMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import com.wortweg.config.EngineConfig;
import com.wortweg.content.Exercise;
import com.wortweg.content.Word;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

import java.io.File;
import java.util.ArrayList;
import java.util.IntSummaryStatistics;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * 06 §5 writing rubric against the real seed (content/seed): every model answer still scores ≥ 90 with the
 * variety rule, while repeated filler (review M3) and English text stay well below the pass mark.
 */
class WritingRubricSeedTest {

    private static final File SEED = new File("../content/seed");
    private static Map<String, Word> words;
    private static List<Exercise> writing;

    @BeforeAll
    static void load() throws Exception {
        ObjectMapper json = JsonMapper.builder()
                .disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
                .addModule(new JavaTimeModule())
                .build();
        List<Word> all = new ArrayList<>();
        for (String f : List.of("easy", "medium", "hard")) {
            all.addAll(json.readValue(new File(SEED, "words/" + f + ".json"), new TypeReference<List<Word>>() { }));
        }
        words = all.stream().collect(Collectors.toMap(Word::id, Function.identity()));
        writing = new ArrayList<>();
        for (String l : List.of("easy", "medium", "hard")) {
            writing.addAll(json.readValue(new File(SEED, "exercises/writing-" + l + ".json"),
                    new TypeReference<List<Exercise>>() { }));
        }
    }

    private static List<Word> resolve(List<String> ids) {
        return ids == null ? List.of() : ids.stream().map(words::get).filter(Objects::nonNull).toList();
    }

    private static int grade(Exercise e, String text) {
        return WritingRubricGrader.grade(e.writing(), text, resolve(e.writing().requiredWordIds()),
                resolve(e.wordIds())).total();
    }

    private static Exercise byId(String id) {
        return writing.stream().filter(e -> e.id().equals(id)).findFirst().orElseThrow();
    }

    @Test
    void everyModelAnswerScoresAtLeast90() {
        assertThat(writing).hasSize(60);
        IntSummaryStatistics stats = new IntSummaryStatistics();
        for (Exercise e : writing) {
            int score = grade(e, e.writing().modelAnswerDe());
            stats.accept(score);
            assertThat(score).as(e.id() + " model answer").isGreaterThanOrEqualTo(90);
        }
        System.out.println("Model answer rubric scores: min=" + stats.getMin() + " max=" + stats.getMax()
                + " avg=" + String.format("%.1f", stats.getAverage()));
    }

    @Test
    void repeatedSentenceSpamFailsOnRealExercise() {
        Exercise e = byId("wr-easy-01");
        int spam = grade(e, "Hallo Name sein. ".repeat(10));
        System.out.println("M3 spam score on wr-easy-01: " + spam);
        assertThat(spam).isLessThanOrEqualTo(EngineConfig.PASS_SCORE - 30);
        // repeating the model answer itself does not pay either
        String doubled = (e.writing().modelAnswerDe() + " ").repeat(3);
        assertThat(grade(e, doubled)).isLessThan(EngineConfig.PASS_SCORE);
    }

    @Test
    void englishTextScoresLow() {
        Exercise e = byId("wr-easy-01");
        int score = grade(e, "Hello everyone! My name is Ravi and I am 28 years old. I am new in the course. "
                + "What is your name? Are you new too? See you tomorrow, bye!");
        System.out.println("English text score on wr-easy-01: " + score);
        assertThat(score).isLessThan(50);
    }
}
