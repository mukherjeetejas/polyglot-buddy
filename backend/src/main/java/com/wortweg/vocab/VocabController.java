package com.wortweg.vocab;

import com.wortweg.content.Level;
import com.wortweg.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/vocab")
@Tag(name = "Vocabulary")
public class VocabController {

    private final VocabService vocab;

    public VocabController(VocabService vocab) {
        this.vocab = vocab;
    }

    @GetMapping("/progress")
    @Operation(summary = "Progress for every word matching the filter (NOT_INTRODUCED rows included)")
    public List<VocabDtos.WordProgressView> progress(@AuthenticationPrincipal UserPrincipal principal,
                                                     @RequestParam(required = false) Level level,
                                                     @RequestParam(required = false) WordStatus status) {
        return vocab.progress(principal.userId(), level, status);
    }

    @GetMapping("/progress/{wordId}")
    @Operation(summary = "Progress for one word, with answer history")
    public VocabDtos.WordProgressDetail progressDetail(@AuthenticationPrincipal UserPrincipal principal,
                                                       @PathVariable String wordId) {
        return vocab.progressDetail(principal.userId(), wordId);
    }

    @PostMapping("/introduce")
    @Operation(summary = "Introduce words early (max 20)")
    public List<VocabDtos.WordProgressView> introduce(@AuthenticationPrincipal UserPrincipal principal,
                                                      @Valid @RequestBody VocabDtos.IntroduceRequest req) {
        return vocab.introduce(principal.userId(), req.wordIds());
    }

    @GetMapping("/session")
    @Operation(summary = "Build a practice session (due + weak ≥ 30% + recent)")
    public VocabDtos.VocabSession session(@AuthenticationPrincipal UserPrincipal principal,
                                          @RequestParam(defaultValue = "20") int size,
                                          @RequestParam(required = false) Level level,
                                          @RequestParam(defaultValue = "MIXED") SessionBuilder.Focus focus) {
        return vocab.session(principal.userId(), size, level, focus);
    }

    @PostMapping("/answers")
    @Operation(summary = "Check one answer on the server and update progress")
    public VocabDtos.VocabAnswerResult answer(@AuthenticationPrincipal UserPrincipal principal,
                                              @Valid @RequestBody VocabDtos.VocabAnswer req) {
        return vocab.answer(principal.userId(), req);
    }

    @GetMapping("/weak")
    @Operation(summary = "Weak words, weakest first")
    public List<VocabDtos.WeakWordView> weak(@AuthenticationPrincipal UserPrincipal principal,
                                             @RequestParam(defaultValue = "20") int limit) {
        return vocab.weak(principal.userId(), limit);
    }
}
