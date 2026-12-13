package com.wortweg.user;

import com.wortweg.common.ApiException;
import com.wortweg.common.ErrorCode;
import com.wortweg.security.LoginRateLimiter;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirements;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/auth")
@Tag(name = "Auth")
@SecurityRequirements
public class AuthController {

    private final UserService users;
    private final LoginRateLimiter rateLimiter;

    public AuthController(UserService users, LoginRateLimiter rateLimiter) {
        this.users = users;
        this.rateLimiter = rateLimiter;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create an account; returns a JWT")
    public UserDtos.AuthResponse register(@Valid @RequestBody UserDtos.RegisterRequest req) {
        return users.register(req);
    }

    @PostMapping("/login")
    @Operation(summary = "Log in; returns a JWT (rate limited: 10/min per IP)")
    public UserDtos.AuthResponse login(@Valid @RequestBody UserDtos.LoginRequest req, HttpServletRequest http) {
        if (!rateLimiter.tryAcquire(http.getRemoteAddr())) {
            throw new ApiException(ErrorCode.RATE_LIMITED, "Too many login attempts. Try again in a minute.");
        }
        return users.login(req);
    }
}
