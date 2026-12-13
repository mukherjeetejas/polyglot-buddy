package com.wortweg.user;

import com.wortweg.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/me")
@Tag(name = "User")
public class MeController {

    private final UserService users;

    public MeController(UserService users) {
        this.users = users;
    }

    @GetMapping
    @Operation(summary = "The current user")
    public UserDtos.UserView me(@AuthenticationPrincipal UserPrincipal principal) {
        return UserDtos.UserView.of(users.get(principal.userId()));
    }

    @PatchMapping("/settings")
    @Operation(summary = "Update some settings (Partial<Settings>)")
    public UserDtos.UserView updateSettings(@AuthenticationPrincipal UserPrincipal principal,
                                            @RequestBody UserDtos.SettingsPatch patch) {
        return users.updateSettings(principal.userId(), patch);
    }
}
