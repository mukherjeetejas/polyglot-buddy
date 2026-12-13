package com.wortweg.content;

import com.wortweg.content.dto.ContentVersion;
import com.wortweg.content.dto.ExercisePublic;
import com.wortweg.content.dto.ExerciseSummary;
import com.wortweg.content.dto.LessonDetail;
import com.wortweg.content.dto.LessonSummary;
import com.wortweg.content.dto.WordView;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Arrays;
import java.util.List;
import java.util.concurrent.TimeUnit;
import java.util.function.Supplier;

/** Public, cacheable content endpoints. ETag = "contentVersion"; supports If-None-Match → 304. */
@RestController
@RequestMapping("/content")
@Tag(name = "Content", description = "Read-only learning content (public, cacheable)")
public class ContentController {

    private static final CacheControl CACHE_CONTROL = CacheControl.maxAge(86400, TimeUnit.SECONDS).cachePublic();

    private final ContentService content;

    public ContentController(ContentService content) {
        this.content = content;
    }

    @GetMapping("/version")
    @Operation(summary = "Current content version and counts (no cache headers)")
    public ContentVersion version() {
        return content.contentVersion();
    }

    @GetMapping("/words")
    @Operation(summary = "All words (450), optionally filtered by level")
    public ResponseEntity<List<WordView>> words(
            @RequestParam(required = false) Level level,
            @Parameter(hidden = true) @RequestHeader(value = HttpHeaders.IF_NONE_MATCH, required = false) String ifNoneMatch) {
        return cached(ifNoneMatch, () -> content.words(level));
    }

    @GetMapping("/words/{id}")
    @Operation(summary = "One word")
    public ResponseEntity<WordView> word(
            @PathVariable String id,
            @Parameter(hidden = true) @RequestHeader(value = HttpHeaders.IF_NONE_MATCH, required = false) String ifNoneMatch) {
        return cached(ifNoneMatch, () -> content.wordView(id));
    }

    @GetMapping("/lessons")
    @Operation(summary = "All 100 lesson summaries")
    public ResponseEntity<List<LessonSummary>> lessons(
            @Parameter(hidden = true) @RequestHeader(value = HttpHeaders.IF_NONE_MATCH, required = false) String ifNoneMatch) {
        return cached(ifNoneMatch, content::lessonSummaries);
    }

    @GetMapping("/lessons/{day}")
    @Operation(summary = "Lesson detail for a track day")
    public ResponseEntity<LessonDetail> lesson(
            @PathVariable int day,
            @Parameter(hidden = true) @RequestHeader(value = HttpHeaders.IF_NONE_MATCH, required = false) String ifNoneMatch) {
        return cached(ifNoneMatch, () -> content.lessonDetail(day));
    }

    @GetMapping("/exercises")
    @Operation(summary = "Exercise summaries, optionally filtered by type and level")
    public ResponseEntity<List<ExerciseSummary>> exercises(
            @RequestParam(required = false) ExerciseType type,
            @RequestParam(required = false) Level level,
            @Parameter(hidden = true) @RequestHeader(value = HttpHeaders.IF_NONE_MATCH, required = false) String ifNoneMatch) {
        return cached(ifNoneMatch, () -> content.exerciseSummaries(type, level));
    }

    @GetMapping("/exercises/{id}")
    @Operation(summary = "Exercise detail with answer keys removed")
    public ResponseEntity<ExercisePublic> exercise(
            @PathVariable String id,
            @Parameter(hidden = true) @RequestHeader(value = HttpHeaders.IF_NONE_MATCH, required = false) String ifNoneMatch) {
        return cached(ifNoneMatch, () -> content.exercisePublic(id));
    }

    private <T> ResponseEntity<T> cached(String ifNoneMatch, Supplier<T> body) {
        String etag = "\"" + content.version() + "\"";
        if (matches(ifNoneMatch, etag)) {
            return ResponseEntity.status(HttpStatus.NOT_MODIFIED).eTag(etag).cacheControl(CACHE_CONTROL).build();
        }
        T value = body.get(); // may throw NOT_FOUND
        return ResponseEntity.ok().eTag(etag).cacheControl(CACHE_CONTROL).body(value);
    }

    static boolean matches(String ifNoneMatch, String etag) {
        if (ifNoneMatch == null || ifNoneMatch.isBlank()) {
            return false;
        }
        return Arrays.stream(ifNoneMatch.split(","))
                .map(String::trim)
                .map(t -> t.startsWith("W/") ? t.substring(2) : t)
                .anyMatch(t -> t.equals("*") || t.equals(etag));
    }
}
