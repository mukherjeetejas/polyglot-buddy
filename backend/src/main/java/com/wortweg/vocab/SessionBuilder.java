package com.wortweg.vocab;

import com.wortweg.config.EngineConfig;
import com.wortweg.content.Word;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Random;
import java.util.Set;
import java.util.function.Predicate;

/** Builds a practice session (06 §3). Pure: time and randomness are passed in. */
public final class SessionBuilder {

    public enum Focus { MIXED, WEAK, DUE }

    public enum Source { WEAK, DUE, RECENT, FILL }

    public record Candidate(WordProgress progress, Word word) {
    }

    public record Item(String itemId, String wordId, VocabMode mode, String prompt, String ttsText,
                       List<String> options, Source source) {
    }

    public record Session(List<Item> items, int due, int weak, int recent) {
    }

    private record Pick(Candidate candidate, Source source) {
    }

    private SessionBuilder() {
    }

    public static Session build(List<Candidate> pool, List<Word> allWords, int size, Focus focus, Instant now,
                                Random random) {
        int n = Math.max(1, size);
        List<Candidate> weak = pool.stream()
                .filter(c -> RecentAccuracy.isWeak(c.progress()))
                .sorted(Comparator.comparingDouble((Candidate c) -> RecentAccuracy.weaknessScore(c.progress())).reversed()
                        .thenComparing(c -> c.word().id()))
                .toList();
        List<Candidate> due = pool.stream()
                .filter(c -> c.progress().getDueAt() != null && !c.progress().getDueAt().isAfter(now))
                .sorted(Comparator.comparing((Candidate c) -> c.progress().getDueAt())
                        .thenComparingInt(c -> c.progress().getBox())
                        .thenComparing(c -> c.word().id()))
                .toList();
        Instant recentSince = now.minus(EngineConfig.RECENT_WINDOW);
        List<Candidate> recent = pool.stream()
                .filter(c -> c.progress().getIntroducedAt() != null && !c.progress().getIntroducedAt().isBefore(recentSince))
                .filter(c -> c.progress().getStatus() != WordStatus.MASTERED)
                .sorted(Comparator.comparing((Candidate c) -> c.progress().getIntroducedAt()).reversed()
                        .thenComparing(c -> c.word().id()))
                .toList();
        List<Candidate> lowestBox = pool.stream()
                .sorted(Comparator.comparingInt((Candidate c) -> c.progress().getBox())
                        .thenComparing(c -> c.progress().getDueAt() == null ? Instant.MAX : c.progress().getDueAt())
                        .thenComparing(c -> c.word().id()))
                .toList();

        Map<String, Pick> picked = new LinkedHashMap<>();
        switch (focus) {
            case WEAK -> take(picked, weak, n, Source.WEAK);
            case DUE -> take(picked, due, n, Source.DUE);
            case MIXED -> {
                int weakQuota = (int) Math.ceil(EngineConfig.WEAK_SHARE * n);
                take(picked, weak, Math.min(weakQuota, n), Source.WEAK);
                take(picked, due, n, Source.DUE);
                take(picked, weak, n, Source.WEAK); // more weak words if there weren't enough due ones
                take(picked, recent, n, Source.RECENT);
                take(picked, lowestBox, n, Source.FILL);
            }
        }

        List<Pick> picks = new ArrayList<>(picked.values());
        shuffleNoAdjacentRepeat(picks, random);

        Set<String> weakIds = new LinkedHashSet<>();
        weak.forEach(c -> weakIds.add(c.word().id()));
        List<Item> items = new ArrayList<>();
        int dueCount = 0;
        int weakCount = 0;
        int recentCount = 0;
        for (int i = 0; i < picks.size(); i++) {
            Pick p = picks.get(i);
            Word w = p.candidate().word();
            boolean isWeak = weakIds.contains(w.id());
            VocabMode mode = chooseMode(w, p.candidate().progress().getBox(), isWeak, random);
            items.add(buildItem("it-" + (i + 1) + "-" + w.id(), w, mode, allWords, random, p.source()));
            switch (p.source()) {
                case WEAK -> weakCount++;
                case RECENT -> recentCount++;
                case DUE, FILL -> dueCount++;
            }
        }
        return new Session(items, dueCount, weakCount, recentCount);
    }

    private static void take(Map<String, Pick> picked, List<Candidate> from, int target, Source source) {
        for (Candidate c : from) {
            if (picked.size() >= target) {
                return;
            }
            picked.putIfAbsent(c.word().id(), new Pick(c, source));
        }
    }

    /** Shuffle; the same word never appears twice in a row (ids are unique, but we enforce it anyway). */
    static void shuffleNoAdjacentRepeat(List<Pick> picks, Random random) {
        Collections.shuffle(picks, random);
        for (int i = 1; i < picks.size(); i++) {
            String prev = picks.get(i - 1).candidate().word().id();
            if (picks.get(i).candidate().word().id().equals(prev)) {
                for (int j = i + 1; j < picks.size(); j++) {
                    if (!picks.get(j).candidate().word().id().equals(prev)) {
                        Collections.swap(picks, i, j);
                        break;
                    }
                }
            }
        }
    }

    /**
     * box 0–1 → DE_TO_EN_CHOICE (ARTICLE for nouns 30% of the time); box 2–3 → EN_TO_DE_TYPE / LISTEN_TYPE /
     * ARTICLE (nouns); box ≥ 4 → EN_TO_DE_TYPE or LISTEN_TYPE. Weak words always get a typing mode.
     */
    public static VocabMode chooseMode(Word w, int box, boolean weak, Random random) {
        if (weak) {
            return random.nextBoolean() ? VocabMode.EN_TO_DE_TYPE : VocabMode.LISTEN_TYPE;
        }
        if (box <= 1) {
            if (w.isNoun() && random.nextDouble() < EngineConfig.ARTICLE_MODE_CHANCE_LOW_BOX) {
                return VocabMode.ARTICLE;
            }
            return VocabMode.DE_TO_EN_CHOICE;
        }
        if (box <= 3) {
            List<VocabMode> modes = w.isNoun()
                    ? List.of(VocabMode.EN_TO_DE_TYPE, VocabMode.LISTEN_TYPE, VocabMode.ARTICLE)
                    : List.of(VocabMode.EN_TO_DE_TYPE, VocabMode.LISTEN_TYPE);
            return modes.get(random.nextInt(modes.size()));
        }
        return random.nextBoolean() ? VocabMode.EN_TO_DE_TYPE : VocabMode.LISTEN_TYPE;
    }

    static Item buildItem(String itemId, Word w, VocabMode mode, List<Word> allWords, Random random, Source source) {
        return switch (mode) {
            case DE_TO_EN_CHOICE -> new Item(itemId, w.id(), mode, w.germanTarget(), null,
                    choiceOptions(w, allWords, random), source);
            case EN_TO_DE_TYPE -> new Item(itemId, w.id(), mode, w.translation(), null, null, source);
            case LISTEN_TYPE -> new Item(itemId, w.id(), mode, "", w.germanTarget(), null, source);
            case ARTICLE -> new Item(itemId, w.id(), mode, w.lemma(), null, List.of("der", "die", "das"), source);
        };
    }

    /**
     * The correct translation plus 3 translations from the same level and part of speech (same theme if possible),
     * never equal to the correct one. Falls back to the same level, then any word.
     */
    public static List<String> choiceOptions(Word w, List<Word> allWords, Random random) {
        String correct = w.translation();
        Set<String> blocked = new LinkedHashSet<>();
        blocked.add(key(correct));
        w.altTranslationsOrEmpty().forEach(a -> blocked.add(key(a)));

        List<String> distractors = new ArrayList<>();
        List<Predicate<Word>> tiers = List.of(
                o -> o.level() == w.level() && eq(o.partOfSpeech(), w.partOfSpeech()) && eq(o.theme(), w.theme()),
                o -> o.level() == w.level() && eq(o.partOfSpeech(), w.partOfSpeech()),
                o -> o.level() == w.level(),
                o -> true);
        for (Predicate<Word> tier : tiers) {
            List<Word> candidates = new ArrayList<>(allWords.stream()
                    .filter(o -> !o.id().equals(w.id()))
                    .filter(tier)
                    .toList());
            Collections.shuffle(candidates, random);
            for (Word o : candidates) {
                if (distractors.size() >= EngineConfig.CHOICE_OPTIONS - 1) {
                    break;
                }
                if (blocked.add(key(o.translation()))) {
                    distractors.add(o.translation());
                }
            }
            if (distractors.size() >= EngineConfig.CHOICE_OPTIONS - 1) {
                break;
            }
        }
        List<String> options = new ArrayList<>(distractors);
        options.add(correct);
        Collections.shuffle(options, random);
        return options;
    }

    private static boolean eq(String a, String b) {
        return a != null && a.equals(b);
    }

    private static String key(String s) {
        return s == null ? "" : s.trim().toLowerCase(Locale.ROOT);
    }
}
