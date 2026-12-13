package com.wortweg.lesson;

import com.wortweg.vocab.RecentAccuracy;
import com.wortweg.vocab.WordProgress;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Word/exercise selection for lesson runs: warm-up words and REVIEW resolution (06 §8). Pure. */
public final class ReviewResolver {

    /** One past attempt (projection). */
    public record AttemptInfo(String exerciseId, int score, Instant submittedAt) {
    }

    private ReviewResolver() {
    }

    /** The N weakest introduced words, filled with the lowest-box words if fewer are weak. */
    public static List<String> weakestWords(List<WordProgress> introduced, int n) {
        LinkedHashSet<String> out = new LinkedHashSet<>();
        introduced.stream()
                .filter(RecentAccuracy::isWeak)
                .sorted(Comparator.<WordProgress>comparingDouble(RecentAccuracy::weaknessScore).reversed()
                        .thenComparing(WordProgress::getWordId))
                .limit(n)
                .forEach(p -> out.add(p.getWordId()));
        if (out.size() < n) {
            introduced.stream()
                    .sorted(Comparator.comparingInt(WordProgress::getBox)
                            .thenComparing(p -> p.getDueAt() == null ? Instant.MAX : p.getDueAt())
                            .thenComparing(WordProgress::getWordId))
                    .forEach(p -> {
                        if (out.size() < n) {
                            out.add(p.getWordId());
                        }
                    });
        }
        return new ArrayList<>(out);
    }

    /**
     * The K attempted exercises with the lowest best score (ties → the one practised longest ago).
     * If fewer than K were attempted, fill with unattempted HARD exercises (ascending id; ones in
     * {@code avoidIfPossible}, e.g. the final test, are used last).
     */
    public static List<String> lowestExercises(List<AttemptInfo> attempts, List<String> hardExerciseIds, int k,
                                               Collection<String> avoidIfPossible) {
        Map<String, Integer> best = new HashMap<>();
        Map<String, Instant> last = new HashMap<>();
        for (AttemptInfo a : attempts) {
            best.merge(a.exerciseId(), a.score(), Math::max);
            if (a.submittedAt() != null) {
                last.merge(a.exerciseId(), a.submittedAt(), (x, y) -> x.isAfter(y) ? x : y);
            }
        }
        List<String> out = new ArrayList<>(best.keySet().stream()
                .sorted(Comparator.comparingInt((String id) -> best.get(id))
                        .thenComparing(id -> last.getOrDefault(id, Instant.MIN))
                        .thenComparing(id -> id))
                .limit(k)
                .toList());
        Set<String> avoid = Set.copyOf(avoidIfPossible);
        List<String> fill = hardExerciseIds.stream().sorted()
                .filter(id -> !best.containsKey(id))
                .sorted(Comparator.comparing((String id) -> avoid.contains(id)).thenComparing(id -> id))
                .toList();
        for (String id : fill) {
            if (out.size() >= k) {
                break;
            }
            out.add(id);
        }
        return out;
    }

    /** Up to {@code max} words for the warm-up: weak words first (weakest first), then due words (oldest due first). */
    public static List<String> warmupWords(List<WordProgress> introduced, Collection<String> exclude, Instant now,
                                           int max) {
        LinkedHashSet<String> out = new LinkedHashSet<>();
        Set<String> excluded = Set.copyOf(exclude);
        introduced.stream()
                .filter(p -> !excluded.contains(p.getWordId()))
                .filter(RecentAccuracy::isWeak)
                .sorted(Comparator.<WordProgress>comparingDouble(RecentAccuracy::weaknessScore).reversed()
                        .thenComparing(WordProgress::getWordId))
                .forEach(p -> {
                    if (out.size() < max) {
                        out.add(p.getWordId());
                    }
                });
        introduced.stream()
                .filter(p -> !excluded.contains(p.getWordId()))
                .filter(p -> p.getDueAt() != null && !p.getDueAt().isAfter(now))
                .sorted(Comparator.comparing(WordProgress::getDueAt).thenComparingInt(WordProgress::getBox)
                        .thenComparing(WordProgress::getWordId))
                .forEach(p -> {
                    if (out.size() < max) {
                        out.add(p.getWordId());
                    }
                });
        return new ArrayList<>(out);
    }
}
