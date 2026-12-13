package com.wortweg.lesson;

import com.wortweg.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/lessons")
@Tag(name = "Lessons / track")
public class LessonController {

    private final LessonService lessons;

    public LessonController(LessonService lessons) {
        this.lessons = lessons;
    }

    @GetMapping("/track")
    @Operation(summary = "All 100 stations with my status")
    public List<LessonDtos.TrackStation> track(@AuthenticationPrincipal UserPrincipal principal) {
        return lessons.track(principal.userId());
    }

    @GetMapping("/today")
    @Operation(summary = "Lowest IN_PROGRESS/AVAILABLE lesson, else the next locked one")
    public LessonDtos.Today today(@AuthenticationPrincipal UserPrincipal principal) {
        return lessons.today(principal.userId());
    }

    @PostMapping("/{day}/start")
    @Operation(summary = "Start (or resume) a lesson; 409 LESSON_LOCKED if locked")
    public LessonDtos.LessonRun start(@AuthenticationPrincipal UserPrincipal principal, @PathVariable int day) {
        return lessons.start(principal.userId(), day);
    }

    @GetMapping("/{day}/run")
    @Operation(summary = "Current run state of a lesson")
    public LessonDtos.LessonRun run(@AuthenticationPrincipal UserPrincipal principal, @PathVariable int day) {
        return lessons.run(principal.userId(), day);
    }

    @PostMapping("/{day}/steps/{step}")
    @Operation(summary = "Mark a step done: warmup | newWords | grammar | exercises")
    public LessonDtos.LessonRun step(@AuthenticationPrincipal UserPrincipal principal, @PathVariable int day,
                                     @PathVariable String step,
                                     @RequestBody(required = false) Map<String, Object> body) {
        return lessons.completeStep(principal.userId(), day, step);
    }

    @PostMapping("/{day}/complete")
    @Operation(summary = "Complete the lesson (all four steps must be done, else 409 VALIDATION_FAILED)")
    public LessonDtos.LessonCompletion complete(@AuthenticationPrincipal UserPrincipal principal, @PathVariable int day) {
        return lessons.complete(principal.userId(), day);
    }
}
