package com.wortweg.lesson;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** One per user × started lesson ({@code lesson_progress}). LOCKED/AVAILABLE are computed, never stored. */
@Document(collection = "lesson_progress")
public class LessonProgress {

    public enum Status { IN_PROGRESS, COMPLETED }

    public static final List<String> STEPS = List.of("warmup", "newWords", "grammar", "exercises");

    /** Frozen on start of a REVIEW lesson (06 §8). */
    public record ResolvedReview(List<String> wordIds, List<String> exerciseIds) {
    }

    @Id
    private String id;
    private String userId;
    private int day;
    private Status status;
    private Instant startedAt;
    private Instant completedAt;
    private String completedLocalDate;
    private Map<String, Boolean> steps = emptySteps();
    private Map<String, Integer> exerciseScores = new LinkedHashMap<>();
    private ResolvedReview resolvedReview;
    /** Up to 12 due/weak words chosen when the run starts (REVIEW: the review words). */
    private List<String> warmupWordIds = new ArrayList<>();
    /** Exercise ids of this run (content, or resolved for REVIEW lessons). */
    private List<String> exerciseIds = new ArrayList<>();
    /** New-word quiz tally in this run: answers and Σ values (1 / 0.5 / 0). */
    private int quizAnswers;
    private double quizValue;
    private Integer score;
    private int xpEarned;
    private Boolean passed;

    public static Map<String, Boolean> emptySteps() {
        Map<String, Boolean> m = new LinkedHashMap<>();
        STEPS.forEach(s -> m.put(s, false));
        return m;
    }

    public boolean allStepsDone() {
        return STEPS.stream().allMatch(s -> Boolean.TRUE.equals(getSteps().get(s)));
    }

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getUserId() {
        return userId;
    }

    public void setUserId(String userId) {
        this.userId = userId;
    }

    public int getDay() {
        return day;
    }

    public void setDay(int day) {
        this.day = day;
    }

    public Status getStatus() {
        return status;
    }

    public void setStatus(Status status) {
        this.status = status;
    }

    public Instant getStartedAt() {
        return startedAt;
    }

    public void setStartedAt(Instant startedAt) {
        this.startedAt = startedAt;
    }

    public Instant getCompletedAt() {
        return completedAt;
    }

    public void setCompletedAt(Instant completedAt) {
        this.completedAt = completedAt;
    }

    public String getCompletedLocalDate() {
        return completedLocalDate;
    }

    public void setCompletedLocalDate(String completedLocalDate) {
        this.completedLocalDate = completedLocalDate;
    }

    public Map<String, Boolean> getSteps() {
        if (steps == null) {
            steps = emptySteps();
        }
        for (String s : STEPS) {
            steps.putIfAbsent(s, false);
        }
        return steps;
    }

    public void setSteps(Map<String, Boolean> steps) {
        this.steps = steps == null ? emptySteps() : new LinkedHashMap<>(steps);
    }

    public Map<String, Integer> getExerciseScores() {
        if (exerciseScores == null) {
            exerciseScores = new LinkedHashMap<>();
        }
        return exerciseScores;
    }

    public void setExerciseScores(Map<String, Integer> exerciseScores) {
        this.exerciseScores = exerciseScores == null ? new LinkedHashMap<>() : new LinkedHashMap<>(exerciseScores);
    }

    public ResolvedReview getResolvedReview() {
        return resolvedReview;
    }

    public void setResolvedReview(ResolvedReview resolvedReview) {
        this.resolvedReview = resolvedReview;
    }

    public List<String> getWarmupWordIds() {
        if (warmupWordIds == null) {
            warmupWordIds = new ArrayList<>();
        }
        return warmupWordIds;
    }

    public void setWarmupWordIds(List<String> warmupWordIds) {
        this.warmupWordIds = warmupWordIds == null ? new ArrayList<>() : new ArrayList<>(warmupWordIds);
    }

    public List<String> getExerciseIds() {
        if (exerciseIds == null) {
            exerciseIds = new ArrayList<>();
        }
        return exerciseIds;
    }

    public void setExerciseIds(List<String> exerciseIds) {
        this.exerciseIds = exerciseIds == null ? new ArrayList<>() : new ArrayList<>(exerciseIds);
    }

    public int getQuizAnswers() {
        return quizAnswers;
    }

    public void setQuizAnswers(int quizAnswers) {
        this.quizAnswers = quizAnswers;
    }

    public double getQuizValue() {
        return quizValue;
    }

    public void setQuizValue(double quizValue) {
        this.quizValue = quizValue;
    }

    public Integer getScore() {
        return score;
    }

    public void setScore(Integer score) {
        this.score = score;
    }

    public int getXpEarned() {
        return xpEarned;
    }

    public void setXpEarned(int xpEarned) {
        this.xpEarned = xpEarned;
    }

    public Boolean getPassed() {
        return passed;
    }

    public void setPassed(Boolean passed) {
        this.passed = passed;
    }
}
