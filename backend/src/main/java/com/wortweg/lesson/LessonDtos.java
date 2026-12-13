package com.wortweg.lesson;

import com.wortweg.content.Level;
import com.wortweg.content.dto.LessonDetail;
import io.swagger.v3.oas.annotations.media.Schema;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

public final class LessonDtos {

    private LessonDtos() {
    }

    @Schema(name = "TrackStation")
    public record TrackStation(int day, Level level, String kind, String title, StationStatus status,
                               @Schema(nullable = true) Integer score,
                               @Schema(nullable = true) Instant completedAt,
                               @Schema(nullable = true, description = "local date") LocalDate unlocksOn) {
    }

    @Schema(name = "TodayLesson")
    public record Today(TrackStation station, LessonDetail lesson) {
    }

    @Schema(name = "LessonRun")
    public record LessonRun(int day, StationStatus status,
                            @Schema(description = "keys: warmup, newWords, grammar, exercises") Map<String, Boolean> steps,
                            List<String> warmupWordIds, List<String> exerciseIds, List<String> reviewWordIds,
                            Map<String, Integer> exerciseScores) {
    }

    @Schema(name = "LessonCompletion")
    public record LessonCompletion(int day, int score, int xpEarned, int streak,
                                   @Schema(nullable = true) Integer nextDay,
                                   @Schema(nullable = true) LocalDate nextUnlocksOn,
                                   boolean certificate) {
    }
}
