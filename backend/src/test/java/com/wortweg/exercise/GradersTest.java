package com.wortweg.exercise;

import com.wortweg.content.Exercise;
import com.wortweg.content.Level;
import com.wortweg.content.Word;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

/** 06 §5: reading, listening and writing-rubric graders. */
class GradersTest {

    @Nested
    class Reading {
        private final Exercise.Reading reading = new Exercise.Reading("Text", "Text EN", List.of(
                new Exercise.Question("q1", "MCQ", "?", List.of("a", "b", "c", "d"), 1, "because b"),
                new Exercise.Question("q2", "TRUE_FALSE", "?", List.of("Richtig", "Falsch"), 0, "true"),
                new Exercise.Question("q3", "MCQ", "?", List.of("a", "b", "c", "d"), 3, "d")));

        @Test
        void scoreIsRoundedShareOfCorrect() {
            GradeResult r = ReadingGrader.grade(reading, Map.of("q1", 1, "q2", 1, "q3", 3));
            assertThat(r.score()).isEqualTo(67); // round(100·2/3)
            assertThat(r.passed()).isFalse();
            assertThat(r.itemResults()).hasSize(3);
            ItemResult q2 = r.itemResults().get(1);
            assertThat(q2.correct()).isFalse();
            assertThat(q2.given()).isEqualTo("Falsch");
            assertThat(q2.expected()).isEqualTo("Richtig");
            assertThat(q2.explanation()).isEqualTo("true");
        }

        @Test
        void allCorrectPassesAndMissingAnswersAreWrong() {
            assertThat(ReadingGrader.grade(reading, Map.of("q1", 1, "q2", 0, "q3", 3)).score()).isEqualTo(100);
            GradeResult none = ReadingGrader.grade(reading, Map.of());
            assertThat(none.score()).isZero();
            assertThat(none.itemResults().get(0).given()).isEmpty();
        }
    }

    @Nested
    class Listening {
        private final Exercise.Listening listening = new Exercise.Listening("Ich heiße Anna. Ich wohne in Köln.", 0.85,
                List.of(
                        new Exercise.ListeningItem("i1", "DICTATION", "Write it", "Ich wohne in Köln.",
                                List.of("Ich wohne in Köln."), null, null),
                        new Exercise.ListeningItem("i2", "MCQ", "Wer?", null, null, List.of("Anna", "Ravi"), 0)));

        @Test
        void exactDictationAndMcq() {
            GradeResult r = ListeningGrader.grade(listening, Map.of("i1", "ich wohne in köln", "i2", 0));
            assertThat(r.score()).isEqualTo(100);
            assertThat(r.itemResults().get(0).correct()).isTrue();
            assertThat(r.itemResults().get(0).expected()).isEqualTo("Ich wohne in Köln.");
            assertThat(r.itemResults().get(1).given()).isEqualTo("Anna");
        }

        @Test
        void wordLevelLevenshtein() {
            // one of four words wrong → 0.75, not correct
            assertThat(ListeningGrader.dictationScore("Ich wohne in Berlin", "Ich wohne in Köln.")).isCloseTo(0.75, within(1e-9));
            GradeResult r = ListeningGrader.grade(listening, Map.of("i1", "Ich wohne in Berlin", "i2", 1));
            assertThat(r.itemResults().get(0).correct()).isFalse();
            assertThat(r.score()).isEqualTo(38); // round(100·(0.75+0)/2) = 37.5 → 38
            assertThat(ListeningGrader.dictationScore("", "Ich wohne in Köln.")).isZero();
        }

        @Test
        void umlautFoldingFloorsAtPointNine() {
            double s = ListeningGrader.dictationScore("Ich wohne in Koeln", "Ich wohne in Köln.");
            assertThat(s).isCloseTo(0.9, within(1e-9));
            GradeResult r = ListeningGrader.grade(listening, Map.of("i1", "Ich wohne in Koeln", "i2", 0));
            assertThat(r.itemResults().get(0).correct()).as("0.9 ≥ 0.85").isTrue();
        }

        @Test
        void bestOfAcceptedAnswers() {
            Exercise.ListeningItem item = new Exercise.ListeningItem("i1", "DICTATION", "", "Ich bin 20.",
                    List.of("Ich bin 20.", "Ich bin zwanzig."), null, null);
            ItemResult r = ListeningGrader.gradeDictation(item, "Ich bin zwanzig");
            assertThat(r.score()).isEqualTo(1.0);
        }

        @Test
        void mcqAcceptsIndexAsStringOrOptionText() {
            assertThat(ListeningGrader.toIndex("1", List.of("a", "b"))).isEqualTo(1);
            assertThat(ListeningGrader.toIndex("Ravi", List.of("Anna", "Ravi"))).isEqualTo(1);
            assertThat(ListeningGrader.toIndex(null, List.of("Anna"))).isNull();
        }
    }

    @Nested
    class WritingRubric {
        private final Word hallo = new Word("w1", Level.EASY, "greetings", "Hallo", null, "PHRASE", null,
                List.of("hallo"), "hello", List.of(), "/x/", "h", "e", "e", 1);
        private final Word heissen = new Word("w2", Level.EASY, "greetings", "heißen", null, "VERB", null,
                List.of("heißen", "heiße", "heißt"), "to be called", List.of(), "/x/", "h", "e", "e", 1);
        private final Word name = new Word("w3", Level.EASY, "intro", "Name", "der", "NOUN", "die Namen",
                List.of("Name", "Namen"), "name", List.of(), "/x/", "h", "e", "e", 1);
        private final Exercise.Writing task = new Exercise.Writing("Introduce yourself", List.of("w1", "w2", "w3"),
                10, 30, 3, "Hallo!", List.of("V2"));

        private int score(WritingRubricGrader.Rubric r, String key) {
            return r.criteria().stream().filter(c -> c.key().equals(key)).findFirst().orElseThrow().score();
        }

        @Test
        void goodTextGetsFullMarks() {
            String text = "Hallo! Mein Name ist Anna und ich wohne in Köln. Ich heiße Anna Schmidt. Wie heißt du?";
            WritingRubricGrader.Rubric r = WritingRubricGrader.grade(task, text, List.of(hallo, heissen, name), List.of(name));
            assertThat(score(r, "length")).isEqualTo(20);
            assertThat(score(r, "requiredWords")).isEqualTo(30);
            assertThat(score(r, "sentences")).isEqualTo(15);
            assertThat(score(r, "german")).isEqualTo(15);
            assertThat(score(r, "capitalisation")).isEqualTo(20);
            assertThat(r.total()).isEqualTo(100);
        }

        @Test
        void lengthRule() {
            assertThat(WritingRubricGrader.length(task, 5).score()).isEqualTo(10); // 20·5/10
            assertThat(WritingRubricGrader.length(task, 31).score()).isEqualTo(10); // too long
            assertThat(WritingRubricGrader.length(task, 30).score()).isEqualTo(20);
        }

        @Test
        void requiredWordsMatchFormsCaseInsensitiveAndUmlautFolded() {
            WritingRubricGrader.Rubric r = WritingRubricGrader.grade(task, "Ich heisse Anna.",
                    List.of(hallo, heissen, name), List.of());
            assertThat(score(r, "requiredWords")).isEqualTo(10); // 1 of 3 (heiße via folding)
            assertThat(r.criteria().get(1).comment()).contains("Missing: Hallo, Name");
        }

        @Test
        void sentencesProportional() {
            WritingRubricGrader.Rubric r = WritingRubricGrader.grade(task, "Hallo ich heiße Anna und mein Name ist schön.",
                    List.of(), List.of());
            assertThat(score(r, "sentences")).isEqualTo(5); // 15·1/3
        }

        @Test
        void englishTextLosesGermanPoints() {
            WritingRubricGrader.Rubric r = WritingRubricGrader.grade(task,
                    "Hello, my name is Anna and I live in the city. What is your name?", List.of(), List.of());
            assertThat(score(r, "german")).isZero();
            WritingRubricGrader.Rubric mostly = WritingRubricGrader.grade(task,
                    "Ich wohne in Köln und the Stadt is schön und groß.",
                    List.of(), List.of());
            int g = score(mostly, "german");
            assertThat(g).isEqualTo(9); // 8/10 German → 15·(0.8−0.6)/0.35 = 8.6
        }

        @Test
        void lowercaseNounsLoseCapitalisation() {
            WritingRubricGrader.Rubric r = WritingRubricGrader.grade(task, "Hallo. mein name ist Anna. Ich heiße Anna.",
                    List.of(hallo, heissen, name), List.of(name));
            assertThat(score(r, "capitalisation")).isZero();
        }

        @Test
        void repeatedSentenceSpamScoresWellBelowPass() {
            Word sein = new Word("w4", Level.EASY, "basics", "sein", null, "VERB", null,
                    List.of("sein", "bin", "bist", "ist"), "to be", List.of(), "/x/", "h", "e", "e", 1);
            Exercise.Writing easy01 = new Exercise.Writing("New in the course", List.of("w1", "w3", "w4"),
                    25, 60, 3, "Hallo!", List.of("V2"));
            String spam = "Hallo Name sein. ".repeat(10); // 30 words, 10 sentences, 1 distinct (M3 repro)
            WritingRubricGrader.Rubric r = WritingRubricGrader.grade(easy01, spam, List.of(hallo, name, sein), List.of(name));
            assertThat(score(r, "requiredWords")).as("each required word counts once").isEqualTo(30);
            assertThat(score(r, "length")).isZero();
            assertThat(score(r, "sentences")).isZero();
            assertThat(score(r, "german")).isZero();
            assertThat(score(r, "capitalisation")).isZero();
            assertThat(r.total()).isEqualTo(30).isLessThan(70 - 30);
            assertThat(r.criteria().get(2).comment()).contains("Only 1 different");

            // two alternating sentences do not help either
            String alt = "Hallo Name sein. Hallo Name sein gut. ".repeat(4);
            assertThat(WritingRubricGrader.grade(easy01, alt, List.of(hallo, name, sein), List.of(name)).total())
                    .isLessThan(50);

            // the bare required words once: too short to earn the quality criteria
            WritingRubricGrader.Rubric bare = WritingRubricGrader.grade(easy01, "Hallo Name sein.",
                    List.of(hallo, name, sein), List.of(name));
            assertThat(bare.total()).isLessThan(50);
        }

        @Test
        void varietyFactors() {
            assertThat(WritingRubricGrader.tokenVariety(List.of("a", "b", "c", "d"))).isEqualTo(1.0); // TTR 1
            assertThat(WritingRubricGrader.tokenVariety(List.of("a", "b", "a", "b"))).isEqualTo(1.0); // TTR 0.5
            assertThat(WritingRubricGrader.tokenVariety(List.of("a", "a", "a", "a", "a"))).isZero(); // TTR 0.2
            // 7 distinct of 20 tokens: TTR 0.35 → halfway between 0.2 and 0.5
            List<String> t = new java.util.ArrayList<>();
            for (int i = 0; i < 20; i++) {
                t.add(i < 6 ? "w" + i : "x");
            }
            assertThat(WritingRubricGrader.tokenVariety(t)).isCloseTo(0.5, within(1e-9));
            assertThat(WritingRubricGrader.sentenceKeys("Ich bin müde! ich bin  MUEDE. Du nicht?"))
                    .containsExactly("ich bin muede", "ich bin muede", "du nicht");
            assertThat(WritingRubricGrader.sentenceVariety(List.of("a", "a", "b"))).isCloseTo(2.0 / 3, within(1e-9));
            assertThat(WritingRubricGrader.sentenceVariety(List.of())).isZero();
        }

        @Test
        void simpleButVariedBeginnerTextIsNotPenalised() {
            // repeated sentence frame, but different sentences and enough distinct words
            String text = "Ich mag Pizza. Ich mag Pasta. Ich mag Eis. Mein Name ist Anna. Hallo!";
            WritingRubricGrader.Rubric r = WritingRubricGrader.grade(task, text, List.of(hallo, name), List.of(name));
            assertThat(r.total()).isEqualTo(100);
        }

        @Test
        void emptyTextScoresZero() {
            assertThat(WritingRubricGrader.grade(task, "", List.of(hallo), List.of(name)).total()).isZero();
        }
    }
}
