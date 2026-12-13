package com.wortweg.vocab;

import com.wortweg.common.ApiException;
import com.wortweg.config.EngineConfig;
import com.wortweg.content.ContentService;
import com.wortweg.content.ContentSnapshot;
import com.wortweg.content.Lesson;
import com.wortweg.content.Level;
import com.wortweg.content.Word;
import com.wortweg.lesson.LessonProgress;
import com.wortweg.lesson.LessonProgressRepository;
import com.wortweg.stats.StatsWriter;
import com.wortweg.user.UserService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class VocabService {

    private static final Logger log = LoggerFactory.getLogger(VocabService.class);

    private final WordProgressRepository progressRepo;
    private final LessonProgressRepository lessonRepo;
    private final ContentService content;
    private final StatsWriter stats;
    private final UserService users;
    private final Clock clock;
    private final Random random;

    public VocabService(WordProgressRepository progressRepo, LessonProgressRepository lessonRepo,
                        ContentService content, StatsWriter stats, UserService users, Clock clock, Random sessionRandom) {
        this.progressRepo = progressRepo;
        this.lessonRepo = lessonRepo;
        this.content = content;
        this.stats = stats;
        this.users = users;
        this.clock = clock;
        this.random = sessionRandom;
    }

    // ---- reads ---------------------------------------------------------------------------------------------

    public List<VocabDtos.WordProgressView> progress(String userId, Level level, WordStatus status) {
        Map<String, WordProgress> byWord = byWordId(progressRepo.findAll(userId));
        return content.snapshot().words().stream()
                .filter(w -> level == null || w.level() == level)
                .map(w -> {
                    WordProgress p = byWord.get(w.id());
                    return p == null ? VocabDtos.WordProgressView.notIntroduced(w.id()) : VocabDtos.WordProgressView.of(p);
                })
                .filter(v -> status == null || v.status() == status)
                .toList();
    }

    public VocabDtos.WordProgressDetail progressDetail(String userId, String wordId) {
        content.word(wordId); // 404 for unknown words
        return progressRepo.find(userId, wordId)
                .map(p -> VocabDtos.WordProgressDetail.of(VocabDtos.WordProgressView.of(p),
                        p.getHistory().stream()
                                .map(h -> new VocabDtos.HistoryView(h.at(), h.correct(), h.almost(), h.mode()))
                                .toList()))
                .orElseGet(() -> VocabDtos.WordProgressDetail.of(VocabDtos.WordProgressView.notIntroduced(wordId), List.of()));
    }

    public List<VocabDtos.WeakWordView> weak(String userId, int limit) {
        int n = Math.max(1, Math.min(limit, 450));
        ContentSnapshot snap = content.snapshot();
        return weakest(progressRepo.findAll(userId)).stream()
                .filter(p -> snap.wordViewsById().containsKey(p.getWordId()))
                .limit(n)
                .map(p -> VocabDtos.WeakWordView.of(VocabDtos.WordProgressView.of(p), snap.wordViewsById().get(p.getWordId())))
                .toList();
    }

    /** Weak words sorted weakest first. */
    public static List<WordProgress> weakest(List<WordProgress> all) {
        return all.stream()
                .filter(RecentAccuracy::isWeak)
                .sorted(Comparator.<WordProgress>comparingDouble(RecentAccuracy::weaknessScore).reversed()
                        .thenComparing(WordProgress::getWordId))
                .toList();
    }

    public VocabDtos.VocabSession session(String userId, int size, Level level, SessionBuilder.Focus focus) {
        int n = Math.max(1, Math.min(size, EngineConfig.MAX_SESSION_SIZE));
        ContentSnapshot snap = content.snapshot();
        List<SessionBuilder.Candidate> pool = progressRepo.findAll(userId).stream()
                .map(p -> new SessionBuilder.Candidate(p, snap.wordsById().get(p.getWordId())))
                .filter(c -> c.word() != null)
                .filter(c -> level == null || c.word().level() == level)
                .toList();
        SessionBuilder.Session s = SessionBuilder.build(pool, snap.words(), n,
                focus == null ? SessionBuilder.Focus.MIXED : focus, clock.instant(), random);
        List<VocabDtos.VocabItem> items = s.items().stream()
                .map(i -> new VocabDtos.VocabItem(i.itemId(), i.wordId(), i.mode(), i.prompt(), i.ttsText(), i.options()))
                .toList();
        return new VocabDtos.VocabSession(items, new VocabDtos.Composition(s.due(), s.weak(), s.recent()));
    }

    // ---- writes --------------------------------------------------------------------------------------------

    public List<VocabDtos.WordProgressView> introduce(String userId, List<String> wordIds) {
        if (wordIds.size() > EngineConfig.MAX_INTRODUCE_BATCH) {
            throw ApiException.validation("wordIds", "at most " + EngineConfig.MAX_INTRODUCE_BATCH + " words");
        }
        List<String> unknown = wordIds.stream().filter(id -> content.findWord(id).isEmpty()).toList();
        if (!unknown.isEmpty()) {
            throw ApiException.validation("wordIds", "unknown word ids: " + String.join(", ", unknown));
        }
        introduceInternal(userId, wordIds);
        Map<String, WordProgress> byWord = byWordId(progressRepo.findByWordIds(userId, wordIds));
        return new LinkedHashSet<>(wordIds).stream()
                .map(id -> byWord.containsKey(id) ? VocabDtos.WordProgressView.of(byWord.get(id))
                        : VocabDtos.WordProgressView.notIntroduced(id))
                .toList();
    }

    /** Creates progress rows (box 0, due now) for words not yet introduced. Returns how many were created. */
    public int introduceInternal(String userId, Collection<String> wordIds) {
        if (wordIds.isEmpty()) {
            return 0;
        }
        LinkedHashSet<String> wanted = new LinkedHashSet<>(wordIds);
        progressRepo.findByWordIds(userId, wanted).forEach(p -> wanted.remove(p.getWordId()));
        if (wanted.isEmpty()) {
            return 0;
        }
        Instant now = clock.instant();
        List<WordProgress> created = new ArrayList<>();
        for (String id : wanted) {
            WordProgress p = new WordProgress(userId, id);
            LeitnerScheduler.introduce(p, now);
            created.add(p);
        }
        int inserted = 0;
        try {
            progressRepo.insertAll(userId, created);
            inserted = created.size();
        } catch (DuplicateKeyException e) {
            // A concurrent request introduced some of them: insert one by one, ignoring duplicates.
            for (WordProgress p : created) {
                try {
                    p.setId(null);
                    progressRepo.insertAll(userId, List.of(p));
                    inserted++;
                } catch (DuplicateKeyException ignored) {
                    log.debug("Word {} already introduced", p.getWordId());
                }
            }
        }
        stats.recordWordsIntroduced(userId, users.timezone(userId), inserted);
        return inserted;
    }

    public VocabDtos.VocabAnswerResult answer(String userId, VocabDtos.VocabAnswer req) {
        Word word = content.word(req.wordId());
        String tz = users.timezone(userId);
        WordProgress progress = progressRepo.find(userId, word.id()).orElse(null);
        if (progress == null) {
            introduceInternal(userId, List.of(word.id()));
            progress = progressRepo.find(userId, word.id())
                    .orElseThrow(() -> new IllegalStateException("Could not introduce " + word.id()));
        }
        AnswerChecker.Result check = AnswerChecker.check(word, req.mode(), req.answer());
        LeitnerScheduler.Outcome outcome = LeitnerScheduler.applyAnswer(progress, check.correct(), check.almost(),
                req.mode(), req.responseMs(), clock.instant());
        progressRepo.save(userId, progress);

        int masteredDelta = (outcome.newStatus() == WordStatus.MASTERED ? 1 : 0)
                - (outcome.oldStatus() == WordStatus.MASTERED ? 1 : 0);
        double value = !check.correct() ? 0 : check.almost() ? EngineConfig.ALMOST_VALUE : 1.0;
        int xp = check.xp();
        stats.recordVocabAnswer(userId, tz, xp, value, masteredDelta);
        if (req.lessonDay() != null) {
            recordLessonQuiz(userId, req.lessonDay(), word.id(), value);
        }
        return new VocabDtos.VocabAnswerResult(check.correct(), check.almost(), check.expected(), check.note(),
                VocabDtos.WordProgressView.of(progress), outcome.promoted(), outcome.becameWeak(), xp);
    }

    /** Counts the answer toward the lesson's word quiz if the word belongs to the running lesson. */
    private void recordLessonQuiz(String userId, int day, String wordId, double value) {
        lessonRepo.find(userId, day)
                .filter(lp -> lp.getStatus() == LessonProgress.Status.IN_PROGRESS)
                .ifPresent(lp -> {
                    Lesson lesson = content.snapshot().lessonsByDay().get(day);
                    boolean belongs = (lesson != null && lesson.newWordIdsOrEmpty().contains(wordId))
                            || (lp.getResolvedReview() != null && lp.getResolvedReview().wordIds().contains(wordId));
                    if (belongs) {
                        lp.setQuizAnswers(lp.getQuizAnswers() + 1);
                        lp.setQuizValue(lp.getQuizValue() + value);
                        lessonRepo.save(userId, lp);
                    }
                });
    }

    private static Map<String, WordProgress> byWordId(List<WordProgress> list) {
        return list.stream().collect(Collectors.toMap(WordProgress::getWordId, Function.identity(), (a, b) -> a));
    }
}
