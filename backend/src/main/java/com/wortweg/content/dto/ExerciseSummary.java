package com.wortweg.content.dto;

import com.wortweg.content.Exercise;
import com.wortweg.content.ExerciseType;
import com.wortweg.content.Level;
import io.swagger.v3.oas.annotations.media.Schema;

@Schema(name = "ExerciseSummary")
public record ExerciseSummary(String id, ExerciseType type, Level level, String title, String topic,
                              int estimatedMinutes) {

    public static ExerciseSummary of(Exercise e) {
        return new ExerciseSummary(e.id(), e.type(), e.level(), e.title(), e.topic(), e.estimatedMinutes());
    }
}
