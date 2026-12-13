package com.wortweg.content.dto;

import com.wortweg.content.Lesson;
import com.wortweg.content.LessonKind;
import com.wortweg.content.Level;
import io.swagger.v3.oas.annotations.media.Schema;

import java.util.List;

@Schema(name = "LessonDetail")
public record LessonDetail(
        int day,
        Level level,
        LessonKind kind,
        String title,
        String theme,
        List<String> objectives,
        List<WordView> newWords,
        List<ExerciseSummary> exercises,
        @Schema(nullable = true) Lesson.GrammarNote grammarNote,
        @Schema(nullable = true) String culturalTip,
        @Schema(nullable = true) Lesson.ReviewRule review) {
}
