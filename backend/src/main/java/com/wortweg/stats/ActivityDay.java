package com.wortweg.stats;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.util.HashMap;
import java.util.Map;

/**
 * Heatmap row per user × local date ({@code activity_days}). Besides the spec fields
 * (date, xp, answers, minutes) it keeps a few aggregates for {@code /stats/history}.
 */
@Document(collection = "activity_days")
public class ActivityDay {

    public static class ScoreAgg {
        private int count;
        private long sum;

        public void add(int score) {
            count++;
            sum += score;
        }

        public int getCount() {
            return count;
        }

        public void setCount(int count) {
            this.count = count;
        }

        public long getSum() {
            return sum;
        }

        public void setSum(long sum) {
            this.sum = sum;
        }
    }

    @Id
    private String id;
    private String userId;
    private String date;
    private int xp;
    /** Vocabulary answers on this day. */
    private int answers;
    private int minutes;
    private long activeSeconds;
    private Instant firstActivityAt;
    private Instant lastActivityAt;
    /** Σ answer values (1 / 0.5 / 0) for vocab accuracy history. */
    private double vocabCorrect;
    private int wordsIntroduced;
    /** Exercise scores by type (READING/WRITING/LISTENING). */
    private Map<String, ScoreAgg> skillScores = new HashMap<>();

    public ActivityDay() {
    }

    public ActivityDay(String userId, String date) {
        this.userId = userId;
        this.date = date;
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

    public String getDate() {
        return date;
    }

    public void setDate(String date) {
        this.date = date;
    }

    public int getXp() {
        return xp;
    }

    public void setXp(int xp) {
        this.xp = xp;
    }

    public int getAnswers() {
        return answers;
    }

    public void setAnswers(int answers) {
        this.answers = answers;
    }

    public int getMinutes() {
        return minutes;
    }

    public void setMinutes(int minutes) {
        this.minutes = minutes;
    }

    public long getActiveSeconds() {
        return activeSeconds;
    }

    public void setActiveSeconds(long activeSeconds) {
        this.activeSeconds = activeSeconds;
    }

    public Instant getFirstActivityAt() {
        return firstActivityAt;
    }

    public void setFirstActivityAt(Instant firstActivityAt) {
        this.firstActivityAt = firstActivityAt;
    }

    public Instant getLastActivityAt() {
        return lastActivityAt;
    }

    public void setLastActivityAt(Instant lastActivityAt) {
        this.lastActivityAt = lastActivityAt;
    }

    public double getVocabCorrect() {
        return vocabCorrect;
    }

    public void setVocabCorrect(double vocabCorrect) {
        this.vocabCorrect = vocabCorrect;
    }

    public int getWordsIntroduced() {
        return wordsIntroduced;
    }

    public void setWordsIntroduced(int wordsIntroduced) {
        this.wordsIntroduced = wordsIntroduced;
    }

    public Map<String, ScoreAgg> getSkillScores() {
        if (skillScores == null) {
            skillScores = new HashMap<>();
        }
        return skillScores;
    }

    public void setSkillScores(Map<String, ScoreAgg> skillScores) {
        this.skillScores = skillScores;
    }
}
