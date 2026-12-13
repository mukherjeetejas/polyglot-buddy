package com.wortweg.user;

import com.fasterxml.jackson.annotation.JsonIgnore;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.HashSet;
import java.util.Set;

/** Request/response types for auth and user endpoints. */
public final class UserDtos {

    private UserDtos() {
    }

    @Schema(name = "RegisterRequest")
    public record RegisterRequest(
            @NotBlank @Email(message = "must be a valid email") @Size(max = 200) String email,
            @NotBlank @Size(min = 8, max = 200, message = "must be at least 8 characters") String password,
            @NotBlank @Size(max = 60) String displayName,
            @Schema(nullable = true, example = "Asia/Kolkata") String timezone) {
    }

    @Schema(name = "LoginRequest")
    public record LoginRequest(@NotBlank String email, @NotBlank String password) {
    }

    @Schema(name = "User")
    public record UserView(String id, String email, String displayName, Instant createdAt, Settings settings) {
        public static UserView of(User u) {
            return new UserView(u.getId(), u.getEmail(), u.getDisplayName(), u.getCreatedAt(), u.getSettings());
        }
    }

    @Schema(name = "AuthResponse")
    public record AuthResponse(String token, UserView user) {
    }

    /**
     * {@code Partial<Settings>}: a mutable bean so we can tell "absent" from "explicitly null"
     * (voiceName and reminderTime may be set to null).
     */
    @Schema(name = "SettingsPatch", description = "Partial<Settings>: only the keys present are changed")
    public static class SettingsPatch {
        private final Set<String> present = new HashSet<>();
        private String timezone;
        private Double speechRate;
        private String voiceName;
        private String theme;
        private String reminderTime;

        @JsonIgnore
        public boolean has(String field) {
            return present.contains(field);
        }

        public String getTimezone() {
            return timezone;
        }

        public void setTimezone(String timezone) {
            present.add("timezone");
            this.timezone = timezone;
        }

        public Double getSpeechRate() {
            return speechRate;
        }

        public void setSpeechRate(Double speechRate) {
            present.add("speechRate");
            this.speechRate = speechRate;
        }

        @Schema(nullable = true)
        public String getVoiceName() {
            return voiceName;
        }

        public void setVoiceName(String voiceName) {
            present.add("voiceName");
            this.voiceName = voiceName;
        }

        @Schema(allowableValues = {"light", "dark", "system"})
        public String getTheme() {
            return theme;
        }

        public void setTheme(String theme) {
            present.add("theme");
            this.theme = theme;
        }

        @Schema(nullable = true, example = "20:00")
        public String getReminderTime() {
            return reminderTime;
        }

        public void setReminderTime(String reminderTime) {
            present.add("reminderTime");
            this.reminderTime = reminderTime;
        }
    }
}
