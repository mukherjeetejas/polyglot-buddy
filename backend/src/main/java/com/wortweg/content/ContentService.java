package com.wortweg.content;

import com.wortweg.common.ApiException;
import com.wortweg.content.dto.ContentVersion;
import com.wortweg.content.dto.ExercisePublic;
import com.wortweg.content.dto.ExerciseSummary;
import com.wortweg.content.dto.LessonDetail;
import com.wortweg.content.dto.LessonSummary;
import com.wortweg.content.dto.WordView;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

/** Read-only access to content, served from the in-memory (Caffeine) cache. */
@Service
public class ContentService {

    private final ContentLoader loader;
    private final CacheManager cacheManager;

    public ContentService(ContentLoader loader, CacheManager cacheManager) {
        this.loader = loader;
        this.cacheManager = cacheManager;
    }

    public ContentSnapshot snapshot() {
        return loader.load();
    }

    /** Called by the seeder after content changed. */
    public void evictCaches() {
        Cache cache = cacheManager.getCache(ContentLoader.CACHE);
        if (cache != null) {
            cache.clear();
        }
    }

    public String version() {
        return snapshot().version();
    }

    public ContentVersion contentVersion() {
        ContentSnapshot s = snapshot();
        return new ContentVersion(s.version(), s.counts());
    }

    public List<WordView> words(Level level) {
        List<WordView> all = snapshot().wordViews();
        return level == null ? all : all.stream().filter(w -> w.level() == level).toList();
    }

    public WordView wordView(String id) {
        WordView w = snapshot().wordViewsById().get(id);
        if (w == null) {
            throw ApiException.notFound("Word not found: " + id);
        }
        return w;
    }

    public Word word(String id) {
        Word w = snapshot().wordsById().get(id);
        if (w == null) {
            throw ApiException.notFound("Word not found: " + id);
        }
        return w;
    }

    public Optional<Word> findWord(String id) {
        return Optional.ofNullable(snapshot().wordsById().get(id));
    }

    public List<LessonSummary> lessonSummaries() {
        return snapshot().lessonSummaries();
    }

    public LessonDetail lessonDetail(int day) {
        LessonDetail d = snapshot().lessonDetails().get(day);
        if (d == null) {
            throw ApiException.notFound("Lesson not found: day " + day);
        }
        return d;
    }

    public Lesson lesson(int day) {
        Lesson l = snapshot().lessonsByDay().get(day);
        if (l == null) {
            throw ApiException.notFound("Lesson not found: day " + day);
        }
        return l;
    }

    public List<ExerciseSummary> exerciseSummaries(ExerciseType type, Level level) {
        return snapshot().exerciseSummaries().stream()
                .filter(e -> type == null || e.type() == type)
                .filter(e -> level == null || e.level() == level)
                .toList();
    }

    public ExercisePublic exercisePublic(String id) {
        ExercisePublic e = snapshot().publicExercises().get(id);
        if (e == null) {
            throw ApiException.notFound("Exercise not found: " + id);
        }
        return e;
    }

    public Exercise exercise(String id) {
        Exercise e = snapshot().exercisesById().get(id);
        if (e == null) {
            throw ApiException.notFound("Exercise not found: " + id);
        }
        return e;
    }
}
