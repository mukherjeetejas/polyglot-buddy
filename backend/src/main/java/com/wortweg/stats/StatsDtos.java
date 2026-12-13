package com.wortweg.stats;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.wortweg.vocab.WordStatus;
import io.swagger.v3.oas.annotations.media.Schema;

import java.util.Map;

public final class StatsDtos {

    private StatsDtos() {
    }

    @Schema(name = "ExerciseSkillStats")
    public record ExerciseSkill(int avg, int attempts) {
    }

    @Schema(name = "VocabSkillStats")
    public record VocabSkill(double accuracy, int answers) {
    }

    @Schema(name = "SkillStats")
    public record Skills(@JsonProperty("READING") ExerciseSkill reading,
                         @JsonProperty("WRITING") ExerciseSkill writing,
                         @JsonProperty("LISTENING") ExerciseSkill listening,
                         @JsonProperty("VOCAB") VocabSkill vocab) {
    }

    @Schema(name = "StatsOverview")
    public record Overview(long xp, int currentStreak, int longestStreak, int lessonsCompleted, int trackPercent,
                           Map<WordStatus, Integer> wordsByStatus, int dueNow, int weakCount, Skills skills) {
    }

    @Schema(name = "ActivityDay")
    public record Activity(String date, int xp, int answers, int minutes) {
    }

    @Schema(name = "HistoryPoint")
    public record Point(String date, double value) {
    }
}
