package com.wortweg.common;

import org.springframework.http.HttpStatus;

import java.util.Map;

/** Thrown by services; rendered by {@link GlobalExceptionHandler} in the contract's error format. */
public class ApiException extends RuntimeException {

    private final HttpStatus status;
    private final ErrorCode code;
    private final Map<String, String> fieldErrors;

    public ApiException(HttpStatus status, ErrorCode code, String message, Map<String, String> fieldErrors) {
        super(message);
        this.status = status;
        this.code = code;
        this.fieldErrors = fieldErrors;
    }

    public ApiException(ErrorCode code, String message) {
        this(code.defaultStatus(), code, message, null);
    }

    public static ApiException notFound(String message) {
        return new ApiException(ErrorCode.NOT_FOUND, message);
    }

    public static ApiException validation(String message) {
        return new ApiException(ErrorCode.VALIDATION_FAILED, message);
    }

    public static ApiException validation(String field, String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, ErrorCode.VALIDATION_FAILED, message, Map.of(field, message));
    }

    /** 409 with code VALIDATION_FAILED: used when a lesson step/complete precondition isn't met (see contract). */
    public static ApiException conflictValidation(String message) {
        return new ApiException(HttpStatus.CONFLICT, ErrorCode.VALIDATION_FAILED, message, null);
    }

    public static ApiException lessonLocked(String message) {
        return new ApiException(ErrorCode.LESSON_LOCKED, message);
    }

    public static ApiException unauthorized(String message) {
        return new ApiException(ErrorCode.UNAUTHORIZED, message);
    }

    public HttpStatus status() {
        return status;
    }

    public ErrorCode code() {
        return code;
    }

    public Map<String, String> fieldErrors() {
        return fieldErrors;
    }
}
