package com.wortweg.exercise;

import com.wortweg.content.ExerciseType;
import com.wortweg.content.Level;
import com.wortweg.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/exercises")
@Tag(name = "Exercises")
public class ExerciseController {

    private final ExerciseService exercises;

    public ExerciseController(ExerciseService exercises) {
        this.exercises = exercises;
    }

    @PostMapping("/{id}/attempts")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Submit answers; graded on the server")
    public ExerciseDtos.AttemptResult submit(@AuthenticationPrincipal UserPrincipal principal, @PathVariable String id,
                                             @Valid @RequestBody ExerciseDtos.AttemptRequest req) {
        return exercises.submit(principal.userId(), id, req);
    }

    @GetMapping("/{id}/attempts")
    @Operation(summary = "My attempts for an exercise, newest first (max 20)")
    public List<ExerciseDtos.AttemptResult> attempts(@AuthenticationPrincipal UserPrincipal principal,
                                                     @PathVariable String id) {
        return exercises.listAttempts(principal.userId(), id);
    }

    @GetMapping("/progress")
    @Operation(summary = "Best score / attempts per exercise I have attempted")
    public List<ExerciseDtos.ExerciseProgressView> progress(@AuthenticationPrincipal UserPrincipal principal,
                                                            @RequestParam(required = false) ExerciseType type,
                                                            @RequestParam(required = false) Level level) {
        return exercises.progress(principal.userId(), type, level);
    }
}
