package com.wortweg.vocab;

import com.wortweg.content.Level;
import com.wortweg.content.Word;
import com.wortweg.support.Words;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Random;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

/** 06 §3: practice session builder. */
class SessionBuilderTest {

    private static final Instant NOW = Instant.parse("2026-12-14T10:00:00Z");

    private final List<Word> words = new ArrayList<>();

    private Word w(int i, String pos) {
        Word word = Words.word(String.format("w-%03d", i), Level.EASY, i % 2 == 0 ? "food" : "home", pos, "tr" + i);
        words.add(word);
        return word;
    }

    private SessionBuilder.Candidate weak(int i) {
        Word word = w(i, "VERB");
        WordProgress p = Words.progress("u", word.id(), NOW.minus(Duration.ofDays(20)));
        Words.answered(p, NOW.minus(Duration.ofDays(10)), false, false, false);
        p.setDueAt(NOW.plus(Duration.ofDays(1))); // not due, so only "weak" selects it
        return new SessionBuilder.Candidate(p, word);
    }

    private SessionBuilder.Candidate due(int i, int box, Duration overdue) {
        Word word = w(i, "NOUN");
        WordProgress p = Words.progress("u", word.id(), NOW.minus(Duration.ofDays(20)));
        Words.answered(p, NOW.minus(Duration.ofDays(15)), true, true, true, true);
        p.setBox(box);
        p.setDueAt(NOW.minus(overdue));
        return new SessionBuilder.Candidate(p, word);
    }

    private SessionBuilder.Candidate notDue(int i, int box, Instant introducedAt) {
        Word word = w(i, "ADJECTIVE");
        WordProgress p = Words.progress("u", word.id(), introducedAt);
        Words.answered(p, introducedAt, true, true);
        p.setBox(box);
        p.setDueAt(NOW.plus(Duration.ofDays(3)));
        return new SessionBuilder.Candidate(p, word);
    }

    @Test
    void weakWordsAreAtLeastThirtyPercent() {
        List<SessionBuilder.Candidate> pool = new ArrayList<>();
        for (int i = 0; i < 10; i++) {
            pool.add(weak(i));
        }
        for (int i = 10; i < 50; i++) {
            pool.add(due(i, 3, Duration.ofHours(i)));
        }
        SessionBuilder.Session s = SessionBuilder.build(pool, words, 20, SessionBuilder.Focus.MIXED, NOW, new Random(1));
        assertThat(s.items()).hasSize(20);
        assertThat(s.weak()).isGreaterThanOrEqualTo(6); // ceil(0.3 · 20)
        long weakItems = s.items().stream().filter(it -> it.source() == SessionBuilder.Source.WEAK).count();
        assertThat(weakItems).isGreaterThanOrEqualTo(6);
        assertThat(s.due() + s.weak() + s.recent()).isEqualTo(20);
    }

    @Test
    void moreWeakWordsWhenNotEnoughDue() {
        List<SessionBuilder.Candidate> pool = new ArrayList<>();
        for (int i = 0; i < 15; i++) {
            pool.add(weak(i));
        }
        pool.add(due(20, 2, Duration.ofHours(1)));
        SessionBuilder.Session s = SessionBuilder.build(pool, words, 10, SessionBuilder.Focus.MIXED, NOW, new Random(1));
        assertThat(s.items()).hasSize(10);
        assertThat(s.weak()).isEqualTo(9);
        assertThat(s.due()).isEqualTo(1);
    }

    @Test
    void dueOrderedByDueAtThenLowerBox() {
        List<SessionBuilder.Candidate> pool = new ArrayList<>();
        SessionBuilder.Candidate oldest = due(1, 5, Duration.ofDays(3));
        SessionBuilder.Candidate tieLowBox = due(2, 2, Duration.ofDays(1));
        SessionBuilder.Candidate tieHighBox = due(3, 4, Duration.ofDays(1));
        SessionBuilder.Candidate newest = due(4, 2, Duration.ofMinutes(1));
        pool.addAll(List.of(newest, tieHighBox, tieLowBox, oldest));
        SessionBuilder.Session s = SessionBuilder.build(pool, words, 3, SessionBuilder.Focus.DUE, NOW, new Random(3));
        Set<String> ids = new HashSet<>();
        s.items().forEach(i -> ids.add(i.wordId()));
        assertThat(ids).containsExactlyInAnyOrder(oldest.word().id(), tieLowBox.word().id(), tieHighBox.word().id());

        SessionBuilder.Session s2 = SessionBuilder.build(pool, words, 2, SessionBuilder.Focus.DUE, NOW, new Random(3));
        assertThat(s2.items()).extracting(SessionBuilder.Item::wordId)
                .containsExactlyInAnyOrder(oldest.word().id(), tieLowBox.word().id());
    }

    @Test
    void recentThenLowestBoxFill() {
        List<SessionBuilder.Candidate> pool = new ArrayList<>();
        SessionBuilder.Candidate recent = notDue(1, 5, NOW.minus(Duration.ofDays(1)));
        SessionBuilder.Candidate lowBox = notDue(2, 1, NOW.minus(Duration.ofDays(30)));
        SessionBuilder.Candidate highBox = notDue(3, 5, NOW.minus(Duration.ofDays(30)));
        pool.addAll(List.of(highBox, lowBox, recent));
        SessionBuilder.Session s = SessionBuilder.build(pool, words, 2, SessionBuilder.Focus.MIXED, NOW, new Random(3));
        assertThat(s.items()).extracting(SessionBuilder.Item::wordId)
                .containsExactlyInAnyOrder(recent.word().id(), lowBox.word().id());
        assertThat(s.recent()).isEqualTo(1);
    }

    @Test
    void focusWeakOnlyWeak() {
        List<SessionBuilder.Candidate> pool = new ArrayList<>(List.of(weak(1), weak(2), due(3, 2, Duration.ofHours(1))));
        SessionBuilder.Session s = SessionBuilder.build(pool, words, 20, SessionBuilder.Focus.WEAK, NOW, new Random(3));
        assertThat(s.items()).hasSize(2);
        assertThat(s.weak()).isEqualTo(2);
    }

    @Test
    void noDuplicatesAndNoSameWordTwiceInARow() {
        List<SessionBuilder.Candidate> pool = new ArrayList<>();
        for (int i = 0; i < 30; i++) {
            pool.add(i % 3 == 0 ? weak(i) : due(i, i % 6, Duration.ofHours(i)));
        }
        for (int seed = 0; seed < 20; seed++) {
            SessionBuilder.Session s = SessionBuilder.build(pool, words, 20, SessionBuilder.Focus.MIXED, NOW, new Random(seed));
            List<String> ids = s.items().stream().map(SessionBuilder.Item::wordId).toList();
            assertThat(new HashSet<>(ids)).hasSize(ids.size());
            for (int i = 1; i < ids.size(); i++) {
                assertThat(ids.get(i)).isNotEqualTo(ids.get(i - 1));
            }
        }
    }

    @Test
    void emptyPoolGivesEmptySession() {
        SessionBuilder.Session s = SessionBuilder.build(List.of(), words, 20, SessionBuilder.Focus.MIXED, NOW, new Random(3));
        assertThat(s.items()).isEmpty();
    }

    @Test
    void modeRules() {
        Word noun = Words.noun("n", "das", "Haus", "house");
        Word verb = Words.word("v", "gehen", "VERB", "to go", List.of());
        Random r = new Random(7);
        Set<VocabMode> lowNoun = new HashSet<>();
        Set<VocabMode> midVerb = new HashSet<>();
        Set<VocabMode> midNoun = new HashSet<>();
        Set<VocabMode> high = new HashSet<>();
        Set<VocabMode> weak = new HashSet<>();
        for (int i = 0; i < 300; i++) {
            lowNoun.add(SessionBuilder.chooseMode(noun, 1, false, r));
            assertThat(SessionBuilder.chooseMode(verb, 0, false, r)).isEqualTo(VocabMode.DE_TO_EN_CHOICE);
            midVerb.add(SessionBuilder.chooseMode(verb, 3, false, r));
            midNoun.add(SessionBuilder.chooseMode(noun, 2, false, r));
            high.add(SessionBuilder.chooseMode(noun, 5, false, r));
            weak.add(SessionBuilder.chooseMode(noun, 0, true, r));
        }
        assertThat(lowNoun).containsExactlyInAnyOrder(VocabMode.DE_TO_EN_CHOICE, VocabMode.ARTICLE);
        assertThat(midVerb).containsExactlyInAnyOrder(VocabMode.EN_TO_DE_TYPE, VocabMode.LISTEN_TYPE);
        assertThat(midNoun).containsExactlyInAnyOrder(VocabMode.EN_TO_DE_TYPE, VocabMode.LISTEN_TYPE, VocabMode.ARTICLE);
        assertThat(high).containsExactlyInAnyOrder(VocabMode.EN_TO_DE_TYPE, VocabMode.LISTEN_TYPE);
        assertThat(weak).as("weak words always get a typing mode")
                .containsExactlyInAnyOrder(VocabMode.EN_TO_DE_TYPE, VocabMode.LISTEN_TYPE);
    }

    @Test
    void choiceOptionsPreferSameLevelAndPartOfSpeechAndNeverRepeatTheAnswer() {
        List<Word> all = new ArrayList<>();
        Word target = Words.word("t", Level.EASY, "food", "NOUN", "bread");
        all.add(target);
        all.add(Words.word("a", Level.EASY, "food", "NOUN", "milk"));
        all.add(Words.word("b", Level.EASY, "food", "NOUN", "Bread")); // same as answer, must be skipped
        all.add(Words.word("c", Level.EASY, "home", "NOUN", "table"));
        all.add(Words.word("d", Level.EASY, "home", "NOUN", "chair"));
        all.add(Words.word("e", Level.EASY, "food", "VERB", "to eat"));
        all.add(Words.word("f", Level.HARD, "food", "NOUN", "opinion"));
        List<String> opts = SessionBuilder.choiceOptions(target, all, new Random(5));
        assertThat(opts).hasSize(4).contains("bread", "milk", "table", "chair");
        assertThat(opts).doesNotContain("Bread", "to eat", "opinion");
    }

    @Test
    void itemsHaveContractShape() {
        Word noun = Words.noun("n", "das", "Haus", "house");
        List<Word> all = List.of(noun, Words.noun("m", "die", "Maus", "mouse"), Words.noun("k", "der", "Kopf", "head"),
                Words.noun("b", "das", "Bett", "bed"));
        var listen = SessionBuilder.buildItem("i1", noun, VocabMode.LISTEN_TYPE, all, new Random(1), SessionBuilder.Source.DUE);
        assertThat(listen.prompt()).isEmpty();
        assertThat(listen.ttsText()).isEqualTo("das Haus");
        var article = SessionBuilder.buildItem("i2", noun, VocabMode.ARTICLE, all, new Random(1), SessionBuilder.Source.DUE);
        assertThat(article.options()).containsExactly("der", "die", "das");
        assertThat(article.prompt()).isEqualTo("Haus");
        var type = SessionBuilder.buildItem("i3", noun, VocabMode.EN_TO_DE_TYPE, all, new Random(1), SessionBuilder.Source.DUE);
        assertThat(type.prompt()).isEqualTo("house");
        assertThat(type.options()).isNull();
    }
}
