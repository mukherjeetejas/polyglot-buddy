package com.wortweg.vocab;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.wortweg.content.dto.WordView;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;

/** Vocabulary request/response types (04-api-contract.md, "Vocabulary"). */
public final class VocabDtos {

    private VocabDtos() {
    }

    @Schema(name = "WordProgressView")
    public record WordProgressView(String wordId, WordStatus status, int box,
                                   @Schema(nullable = true) Instant dueAt,
                                   @Schema(nullable = true) Double recentAccuracy,
                                   @Schema(description = "newest first") List<Boolean> last5,
                                   int timesSeen, int timesCorrect) {

        public static WordProgressView notIntroduced(String wordId) {
            return new WordProgressView(wordId, WordStatus.NOT_INTRODUCED, 0, null, null, List.of(), 0, 0);
        }

        public static WordProgressView of(WordProgress p) {
            List<Boolean> last5 = p.getHistory().stream().limit(5).map(WordProgress.HistoryEntry::correct).toList();
            return new WordProgressView(p.getWordId(), p.getStatus(), p.getBox(), p.getDueAt(),
                    round(p.getRecentAccuracy()), last5, p.getTimesSeen(), p.getTimesCorrect());
        }

        private static Double round(Double d) {
            return d == null ? null : Math.round(d * 1000.0) / 1000.0;
        }
    }

    @Schema(name = "HistoryEntry")
    public record HistoryView(Instant at, boolean correct, boolean almost, VocabMode mode) {
    }

    @Schema(name = "WordProgressDetail", description = "WordProgressView & {history}")
    public record WordProgressDetail(String wordId, WordStatus status, int box,
                                     @Schema(nullable = true) Instant dueAt,
                                     @Schema(nullable = true) Double recentAccuracy,
                                     List<Boolean> last5, int timesSeen, int timesCorrect,
                                     List<HistoryView> history) {
        public static WordProgressDetail of(WordProgressView v, List<HistoryView> history) {
            return new WordProgressDetail(v.wordId(), v.status(), v.box(), v.dueAt(), v.recentAccuracy(), v.last5(),
                    v.timesSeen(), v.timesCorrect(), history);
        }
    }

    @Schema(name = "WeakWord", description = "WordProgressView & {word: Word}")
    public record WeakWordView(String wordId, WordStatus status, int box,
                               @Schema(nullable = true) Instant dueAt,
                               @Schema(nullable = true) Double recentAccuracy,
                               List<Boolean> last5, int timesSeen, int timesCorrect,
                               WordView word) {
        public static WeakWordView of(WordProgressView v, WordView word) {
            return new WeakWordView(v.wordId(), v.status(), v.box(), v.dueAt(), v.recentAccuracy(), v.last5(),
                    v.timesSeen(), v.timesCorrect(), word);
        }
    }

    @Schema(name = "IntroduceRequest")
    public record IntroduceRequest(@NotNull @Size(min = 1, max = 20) List<@NotBlank String> wordIds) {
    }

    @Schema(name = "VocabItem")
    public record VocabItem(String itemId, String wordId, VocabMode mode,
                            @Schema(description = "DE lemma, EN translation, or '' for LISTEN_TYPE") String prompt,
                            @JsonInclude(JsonInclude.Include.NON_NULL) String ttsText,
                            @JsonInclude(JsonInclude.Include.NON_NULL) List<String> options) {
    }

    @Schema(name = "SessionComposition")
    public record Composition(int due, int weak, int recent) {
    }

    @Schema(name = "VocabSession")
    public record VocabSession(List<VocabItem> items, Composition composition) {
    }

    @Schema(name = "VocabAnswer")
    public record VocabAnswer(@NotBlank String wordId, @NotNull VocabMode mode, @NotNull @Size(max = 200) String answer,
                              @PositiveOrZero long responseMs, @Schema(nullable = true) Integer lessonDay) {
    }

    @Schema(name = "VocabAnswerResult")
    public record VocabAnswerResult(boolean correct, boolean almost, String expected,
                                    @JsonInclude(JsonInclude.Include.NON_NULL) String note,
                                    WordProgressView progress, boolean promoted, boolean becameWeak, int xpEarned) {
    }
}
