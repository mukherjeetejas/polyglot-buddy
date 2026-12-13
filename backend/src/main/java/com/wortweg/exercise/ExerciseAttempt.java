package com.wortweg.exercise;

import com.wortweg.content.ExerciseType;
import com.wortweg.content.Level;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** One graded submission ({@code exercise_attempts}). */
@Document(collection = "exercise_attempts")
public class ExerciseAttempt {

    @Id
    private String id;
    private String userId;
    private String exerciseId;
    private ExerciseType type;
    private Level level;
    private Integer lessonDay;
    private Instant submittedAt;
    private Integer durationSec;
    private Map<String, Object> answers;
    private int score;
    private boolean passed;
    private String graderType;
    private List<ItemResult> itemResults = new ArrayList<>();
    private WritingFeedback writingFeedback;
    private int xpEarned;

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

    public String getExerciseId() {
        return exerciseId;
    }

    public void setExerciseId(String exerciseId) {
        this.exerciseId = exerciseId;
    }

    public ExerciseType getType() {
        return type;
    }

    public void setType(ExerciseType type) {
        this.type = type;
    }

    public Level getLevel() {
        return level;
    }

    public void setLevel(Level level) {
        this.level = level;
    }

    public Integer getLessonDay() {
        return lessonDay;
    }

    public void setLessonDay(Integer lessonDay) {
        this.lessonDay = lessonDay;
    }

    public Instant getSubmittedAt() {
        return submittedAt;
    }

    public void setSubmittedAt(Instant submittedAt) {
        this.submittedAt = submittedAt;
    }

    public Integer getDurationSec() {
        return durationSec;
    }

    public void setDurationSec(Integer durationSec) {
        this.durationSec = durationSec;
    }

    public Map<String, Object> getAnswers() {
        return answers;
    }

    public void setAnswers(Map<String, Object> answers) {
        this.answers = answers;
    }

    public int getScore() {
        return score;
    }

    public void setScore(int score) {
        this.score = score;
    }

    public boolean isPassed() {
        return passed;
    }

    public void setPassed(boolean passed) {
        this.passed = passed;
    }

    public String getGraderType() {
        return graderType;
    }

    public void setGraderType(String graderType) {
        this.graderType = graderType;
    }

    public List<ItemResult> getItemResults() {
        if (itemResults == null) {
            itemResults = new ArrayList<>();
        }
        return itemResults;
    }

    public void setItemResults(List<ItemResult> itemResults) {
        this.itemResults = itemResults;
    }

    public WritingFeedback getWritingFeedback() {
        return writingFeedback;
    }

    public void setWritingFeedback(WritingFeedback writingFeedback) {
        this.writingFeedback = writingFeedback;
    }

    public int getXpEarned() {
        return xpEarned;
    }

    public void setXpEarned(int xpEarned) {
        this.xpEarned = xpEarned;
    }
}
