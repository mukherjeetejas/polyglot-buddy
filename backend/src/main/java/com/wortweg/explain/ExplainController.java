package com.wortweg.explain;

import com.wortweg.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
@Tag(name = "Explanations")
public class ExplainController {

    private final ExplainService explain;

    public ExplainController(ExplainService explain) {
        this.explain = explain;
    }

    @PostMapping("/explain")
    @Operation(summary = "Explain a wrong answer (AI when configured, otherwise a basic explanation from content)")
    public ExplainDtos.ExplainResult explain(@AuthenticationPrincipal UserPrincipal principal,
                                             @Valid @RequestBody ExplainDtos.ExplainRequest req) {
        return explain.explain(principal.userId(), req);
    }
}
