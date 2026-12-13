package com.wortweg.stats;

import com.wortweg.content.ExerciseType;
import com.wortweg.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/stats")
@Tag(name = "Stats")
public class StatsController {

    private final StatsService stats;

    public StatsController(StatsService stats) {
        this.stats = stats;
    }

    @GetMapping("/overview")
    @Operation(summary = "Dashboard numbers")
    public StatsDtos.Overview overview(@AuthenticationPrincipal UserPrincipal principal) {
        return stats.overview(principal.userId());
    }

    @GetMapping("/activity")
    @Operation(summary = "Activity per local date (heatmap); default: last 12 weeks")
    public List<StatsDtos.Activity> activity(@AuthenticationPrincipal UserPrincipal principal,
                                             @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                             @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return stats.activity(principal.userId(), from, to);
    }

    @GetMapping("/history")
    @Operation(summary = "Daily series for the last 90 days")
    public List<StatsDtos.Point> history(
            @AuthenticationPrincipal UserPrincipal principal,
            @Parameter(schema = @Schema(allowableValues = {"vocabAccuracy", "wordsIntroduced", "skillScore"}))
            @RequestParam(defaultValue = "vocabAccuracy") String metric,
            @RequestParam(required = false) ExerciseType type) {
        return stats.history(principal.userId(), metric, type);
    }
}
