package com.wortweg.content.dto;

import com.wortweg.content.ExerciseType;
import com.wortweg.content.LessonKind;
import com.wortweg.content.Level;
import io.swagger.v3.oas.annotations.media.Schema;

import java.util.List;

@Schema(name = "LessonSummary")
public record LessonSummary(int day, Level level, LessonKind kind, String title, String theme, int newWordCount,
                            List<ExerciseType> exerciseTypes) {
}
