package com.wortweg.ai;

/** Any failure of the optional AI call. The message is user-safe (no key, no learner text). */
public class AiUnavailableException extends Exception {

    public AiUnavailableException(String message) {
        super(message);
    }

    public AiUnavailableException(String message, Throwable cause) {
        super(message, cause);
    }
}
