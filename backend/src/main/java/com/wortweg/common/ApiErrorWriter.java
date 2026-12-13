package com.wortweg.common;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.util.Map;

/** Builds {@link ApiError} bodies, both for the controller advice and for security filters. */
@Component
public class ApiErrorWriter {

    private final ObjectMapper objectMapper;
    private final Clock clock;

    public ApiErrorWriter(ObjectMapper objectMapper, Clock clock) {
        this.objectMapper = objectMapper;
        this.clock = clock;
    }

    public ApiError build(HttpStatus status, ErrorCode code, String message, HttpServletRequest request,
                          Map<String, String> fieldErrors) {
        return new ApiError(status.value(), code.name(), message, fullPath(request), Instant.now(clock), fieldErrors);
    }

    public void write(HttpServletResponse response, HttpStatus status, ErrorCode code, String message,
                      HttpServletRequest request) throws IOException {
        ApiError body = build(status, code, message, request, null);
        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        objectMapper.writeValue(response.getOutputStream(), body);
    }

    private static String fullPath(HttpServletRequest request) {
        if (request == null) {
            return null;
        }
        Object forwarded = request.getAttribute("jakarta.servlet.error.request_uri");
        if (forwarded instanceof String s) {
            return s;
        }
        return request.getRequestURI();
    }
}
