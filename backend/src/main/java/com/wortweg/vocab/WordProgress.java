package com.wortweg.vocab;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/** One per user × introduced word ({@code word_progress}). */
@Document(collection = "word_progress")
public class WordProgress {

    /** One answer in the history (newest first, max 10). */
    public record HistoryEntry(Instant at, boolean correct, boolean almost, VocabMode mode, long responseMs) {
    }

    @Id
    private String id;
    private String userId;
    private String wordId;
    private int box;
    private WordStatus status = WordStatus.LEARNING;
    private Instant dueAt;
    private List<HistoryEntry> history = new ArrayList<>();
    private Double recentAccuracy;
    private int timesSeen;
    private int timesCorrect;
    private int consecutiveWrong;
    private Instant introducedAt;
    private Instant lastSeenAt;

    public WordProgress() {
    }

    public WordProgress(String userId, String wordId) {
        this.userId = userId;
        this.wordId = wordId;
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

    public String getWordId() {
        return wordId;
    }

    public void setWordId(String wordId) {
        this.wordId = wordId;
    }

    public int getBox() {
        return box;
    }

    public void setBox(int box) {
        this.box = box;
    }

    public WordStatus getStatus() {
        return status;
    }

    public void setStatus(WordStatus status) {
        this.status = status;
    }

    public Instant getDueAt() {
        return dueAt;
    }

    public void setDueAt(Instant dueAt) {
        this.dueAt = dueAt;
    }

    public List<HistoryEntry> getHistory() {
        if (history == null) {
            history = new ArrayList<>();
        }
        return history;
    }

    public void setHistory(List<HistoryEntry> history) {
        this.history = history == null ? new ArrayList<>() : new ArrayList<>(history);
    }

    public Double getRecentAccuracy() {
        return recentAccuracy;
    }

    public void setRecentAccuracy(Double recentAccuracy) {
        this.recentAccuracy = recentAccuracy;
    }

    public int getTimesSeen() {
        return timesSeen;
    }

    public void setTimesSeen(int timesSeen) {
        this.timesSeen = timesSeen;
    }

    public int getTimesCorrect() {
        return timesCorrect;
    }

    public void setTimesCorrect(int timesCorrect) {
        this.timesCorrect = timesCorrect;
    }

    public int getConsecutiveWrong() {
        return consecutiveWrong;
    }

    public void setConsecutiveWrong(int consecutiveWrong) {
        this.consecutiveWrong = consecutiveWrong;
    }

    public Instant getIntroducedAt() {
        return introducedAt;
    }

    public void setIntroducedAt(Instant introducedAt) {
        this.introducedAt = introducedAt;
    }

    public Instant getLastSeenAt() {
        return lastSeenAt;
    }

    public void setLastSeenAt(Instant lastSeenAt) {
        this.lastSeenAt = lastSeenAt;
    }
}
