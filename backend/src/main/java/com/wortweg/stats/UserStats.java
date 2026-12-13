package com.wortweg.stats;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.mapping.Field;

import java.time.Instant;

/** One per user ({@code user_stats}, {@code _id = userId}), updated on writes. */
@Document(collection = "user_stats")
public class UserStats {

    public static class ExerciseSkill {
        private int attempts;
        private long scoreSum;
        private int avg;

        public void add(int score) {
            attempts++;
            scoreSum += score;
            avg = (int) Math.round((double) scoreSum / attempts);
        }

        public int getAttempts() {
            return attempts;
        }

        public void setAttempts(int attempts) {
            this.attempts = attempts;
        }

        public long getScoreSum() {
            return scoreSum;
        }

        public void setScoreSum(long scoreSum) {
            this.scoreSum = scoreSum;
        }

        public int getAvg() {
            return avg;
        }

        public void setAvg(int avg) {
            this.avg = avg;
        }
    }

    public static class VocabSkill {
        private int answers;
        private double correctValue;
        private double accuracy;

        public void add(double value) {
            answers++;
            correctValue += value;
            accuracy = Math.round(correctValue / answers * 1000.0) / 1000.0;
        }

        public int getAnswers() {
            return answers;
        }

        public void setAnswers(int answers) {
            this.answers = answers;
        }

        public double getCorrectValue() {
            return correctValue;
        }

        public void setCorrectValue(double correctValue) {
            this.correctValue = correctValue;
        }

        public double getAccuracy() {
            return accuracy;
        }

        public void setAccuracy(double accuracy) {
            this.accuracy = accuracy;
        }
    }

    public static class Skills {
        @Field("READING")
        private ExerciseSkill reading = new ExerciseSkill();
        @Field("WRITING")
        private ExerciseSkill writing = new ExerciseSkill();
        @Field("LISTENING")
        private ExerciseSkill listening = new ExerciseSkill();
        @Field("VOCAB")
        private VocabSkill vocab = new VocabSkill();

        public ExerciseSkill forType(String type) {
            return switch (type) {
                case "READING" -> getReading();
                case "WRITING" -> getWriting();
                case "LISTENING" -> getListening();
                default -> throw new IllegalArgumentException(type);
            };
        }

        public ExerciseSkill getReading() {
            if (reading == null) {
                reading = new ExerciseSkill();
            }
            return reading;
        }

        public void setReading(ExerciseSkill reading) {
            this.reading = reading;
        }

        public ExerciseSkill getWriting() {
            if (writing == null) {
                writing = new ExerciseSkill();
            }
            return writing;
        }

        public void setWriting(ExerciseSkill writing) {
            this.writing = writing;
        }

        public ExerciseSkill getListening() {
            if (listening == null) {
                listening = new ExerciseSkill();
            }
            return listening;
        }

        public void setListening(ExerciseSkill listening) {
            this.listening = listening;
        }

        public VocabSkill getVocab() {
            if (vocab == null) {
                vocab = new VocabSkill();
            }
            return vocab;
        }

        public void setVocab(VocabSkill vocab) {
            this.vocab = vocab;
        }
    }

    @Id
    private String id;
    private long xp;
    private int currentStreak;
    private int longestStreak;
    private String lastActiveLocalDate;
    private Instant trackStartedAt;
    private int lessonsCompleted;
    private int wordsIntroduced;
    private int wordsMastered;
    private Skills skills = new Skills();

    public UserStats() {
    }

    public UserStats(String userId) {
        this.id = userId;
    }

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public long getXp() {
        return xp;
    }

    public void setXp(long xp) {
        this.xp = xp;
    }

    public int getCurrentStreak() {
        return currentStreak;
    }

    public void setCurrentStreak(int currentStreak) {
        this.currentStreak = currentStreak;
    }

    public int getLongestStreak() {
        return longestStreak;
    }

    public void setLongestStreak(int longestStreak) {
        this.longestStreak = longestStreak;
    }

    public String getLastActiveLocalDate() {
        return lastActiveLocalDate;
    }

    public void setLastActiveLocalDate(String lastActiveLocalDate) {
        this.lastActiveLocalDate = lastActiveLocalDate;
    }

    public Instant getTrackStartedAt() {
        return trackStartedAt;
    }

    public void setTrackStartedAt(Instant trackStartedAt) {
        this.trackStartedAt = trackStartedAt;
    }

    public int getLessonsCompleted() {
        return lessonsCompleted;
    }

    public void setLessonsCompleted(int lessonsCompleted) {
        this.lessonsCompleted = lessonsCompleted;
    }

    public int getWordsIntroduced() {
        return wordsIntroduced;
    }

    public void setWordsIntroduced(int wordsIntroduced) {
        this.wordsIntroduced = wordsIntroduced;
    }

    public int getWordsMastered() {
        return wordsMastered;
    }

    public void setWordsMastered(int wordsMastered) {
        this.wordsMastered = wordsMastered;
    }

    public Skills getSkills() {
        if (skills == null) {
            skills = new Skills();
        }
        return skills;
    }

    public void setSkills(Skills skills) {
        this.skills = skills;
    }
}
