package com.wortweg.user;

import io.swagger.v3.oas.annotations.media.Schema;

/** User settings (embedded in {@code users}; also the API {@code Settings} type). */
@Schema(name = "Settings")
public record Settings(
        String timezone,
        double speechRate,
        @Schema(nullable = true) String voiceName,
        @Schema(allowableValues = {"light", "dark", "system"}) String theme,
        @Schema(nullable = true, example = "20:00") String reminderTime) {

    public static final double DEFAULT_SPEECH_RATE = 0.9;
    public static final String DEFAULT_THEME = "system";
    public static final String DEFAULT_REMINDER = "20:00";

    public static Settings defaults(String timezone) {
        return new Settings(timezone, DEFAULT_SPEECH_RATE, null, DEFAULT_THEME, DEFAULT_REMINDER);
    }
}
