package com.wortweg.content;

import com.wortweg.content.dto.ContentVersion;
import com.wortweg.content.dto.ExercisePublic;
import com.wortweg.content.dto.ExerciseSummary;
import com.wortweg.content.dto.LessonDetail;
import com.wortweg.content.dto.LessonSummary;
import com.wortweg.content.dto.WordView;

import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Immutable in-memory copy of all content (about 1 MB) plus precomputed API views.
 * Built once and held in the Caffeine cache {@code content}; evicted after a re-seed.
 */
public final class ContentSnapshot {

    private static final Comparator<Word> WORD_ORDER = Comparator
            .comparing(Word::level).thenComparing(Word::id);
    private static final Comparator<Exercise> EXERCISE_ORDER = Comparator
            .comparing(Exercise::type).thenComparing(Exercise::level).thenComparing(Exercise::id);

    private final String version;
    private final ContentVersion.Counts counts;
    private final List<Word> words;
    private final Map<String, Word> wordsById;
    private final List<WordView> wordViews;
    private final Map<String, WordView> wordViewsById;
    private final List<Exercise> exercises;
    private final Map<String, Exercise> exercisesById;
    private final Map<String, ExercisePublic> publicExercises;
    private final List<ExerciseSummary> exerciseSummaries;
    private final Map<Integer, Lesson> lessonsByDay;
    private final List<LessonSummary> lessonSummaries;
    private final Map<Integer, LessonDetail> lessonDetails;

    public ContentSnapshot(String version, List<Word> words, List<Exercise> exercises, List<Lesson> lessons) {
        this.version = version == null ? "0.0.0" : version;
        this.words = words.stream().sorted(WORD_ORDER).toList();
        this.wordsById = index(this.words, Word::id);
        this.wordViews = this.words.stream().map(WordView::of).toList();
        this.wordViewsById = index(this.wordViews, WordView::id);
        this.exercises = exercises.stream().sorted(EXERCISE_ORDER).toList();
        this.exercisesById = index(this.exercises, Exercise::id);
        this.publicExercises = this.exercises.stream()
                .collect(Collectors.toMap(Exercise::id, e -> ExercisePublic.of(e, wordsById),
                        (a, b) -> a, LinkedHashMap::new));
        this.exerciseSummaries = this.exercises.stream().map(ExerciseSummary::of).toList();
        List<Lesson> sortedLessons = lessons.stream().sorted(Comparator.comparingInt(Lesson::day)).toList();
        this.lessonsByDay = index(sortedLessons, Lesson::day);
        this.lessonSummaries = sortedLessons.stream().map(this::summary).toList();
        this.lessonDetails = sortedLessons.stream()
                .collect(Collectors.toMap(Lesson::day, this::detail, (a, b) -> a, LinkedHashMap::new));
        this.counts = new ContentVersion.Counts(this.words.size(), this.exercises.size(), sortedLessons.size());
    }

    private static <K, V> Map<K, V> index(List<V> list, Function<V, K> key) {
        return list.stream().collect(Collectors.toMap(key, Function.identity(), (a, b) -> a, LinkedHashMap::new));
    }

    private LessonSummary summary(Lesson l) {
        List<ExerciseType> types = l.exerciseIdsOrEmpty().stream()
                .map(exercisesById::get).filter(Objects::nonNull)
                .map(Exercise::type).distinct().toList();
        return new LessonSummary(l.day(), l.level(), l.kind(), l.title(), l.theme(), l.newWordIdsOrEmpty().size(), types);
    }

    private LessonDetail detail(Lesson l) {
        List<WordView> newWords = l.newWordIdsOrEmpty().stream()
                .map(wordViewsById::get).filter(Objects::nonNull).toList();
        List<ExerciseSummary> ex = l.exerciseIdsOrEmpty().stream()
                .map(exercisesById::get).filter(Objects::nonNull).map(ExerciseSummary::of).toList();
        return new LessonDetail(l.day(), l.level(), l.kind(), l.title(), l.theme(),
                l.objectives() == null ? List.of() : l.objectives(), newWords, ex,
                l.grammarNote(), l.culturalTip(), l.review());
    }

    public String version() {
        return version;
    }

    public ContentVersion.Counts counts() {
        return counts;
    }

    public List<Word> words() {
        return words;
    }

    public Map<String, Word> wordsById() {
        return wordsById;
    }

    public List<WordView> wordViews() {
        return wordViews;
    }

    public Map<String, WordView> wordViewsById() {
        return wordViewsById;
    }

    public List<Exercise> exercises() {
        return exercises;
    }

    public Map<String, Exercise> exercisesById() {
        return exercisesById;
    }

    public Map<String, ExercisePublic> publicExercises() {
        return publicExercises;
    }

    public List<ExerciseSummary> exerciseSummaries() {
        return exerciseSummaries;
    }

    public Map<Integer, Lesson> lessonsByDay() {
        return lessonsByDay;
    }

    public List<LessonSummary> lessonSummaries() {
        return lessonSummaries;
    }

    public Map<Integer, LessonDetail> lessonDetails() {
        return lessonDetails;
    }
}
