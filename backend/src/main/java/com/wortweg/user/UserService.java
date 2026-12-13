package com.wortweg.user;

import com.wortweg.common.ApiException;
import com.wortweg.common.ErrorCode;
import com.wortweg.common.UserTime;
import com.wortweg.security.JwtService;
import com.wortweg.stats.StatsWriter;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.LocalTime;
import java.time.format.DateTimeParseException;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

@Service
public class UserService {

    private static final Set<String> THEMES = Set.of("light", "dark", "system");
    private static final Pattern HH_MM = Pattern.compile("^\\d{2}:\\d{2}$");

    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final JwtService jwt;
    private final StatsWriter stats;
    private final Clock clock;
    /** Used to keep login timing similar when the email is unknown. */
    private final String dummyHash;

    public UserService(UserRepository users, PasswordEncoder encoder, JwtService jwt, StatsWriter stats, Clock clock) {
        this.users = users;
        this.encoder = encoder;
        this.jwt = jwt;
        this.stats = stats;
        this.clock = clock;
        this.dummyHash = encoder.encode("wortweg-timing-equalizer");
    }

    public static String normalizeEmail(String email) {
        return email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
    }

    public UserDtos.AuthResponse register(UserDtos.RegisterRequest req) {
        String email = normalizeEmail(req.email());
        if (req.timezone() != null && !req.timezone().isBlank() && !UserTime.isValidZone(req.timezone())) {
            throw ApiException.validation("timezone", "must be a valid IANA timezone");
        }
        if (users.findByEmail(email).isPresent()) {
            throw new ApiException(ErrorCode.EMAIL_TAKEN, "An account with this email already exists");
        }
        String tz = req.timezone() == null || req.timezone().isBlank() ? UserTime.DEFAULT_TIMEZONE : req.timezone();
        User user = new User(null, email, req.displayName().trim(), encoder.encode(req.password()),
                clock.instant(), Settings.defaults(tz));
        try {
            user = users.insert(user);
        } catch (DuplicateKeyException e) {
            throw new ApiException(ErrorCode.EMAIL_TAKEN, "An account with this email already exists");
        }
        stats.ensureStats(user.getId());
        return new UserDtos.AuthResponse(jwt.issue(user.getId()), UserDtos.UserView.of(user));
    }

    public UserDtos.AuthResponse login(UserDtos.LoginRequest req) {
        String email = normalizeEmail(req.email());
        User user = users.findByEmail(email).orElse(null);
        if (user == null) {
            encoder.matches(req.password(), dummyHash);
            throw ApiException.unauthorized("Invalid email or password");
        }
        if (!encoder.matches(req.password(), user.getPasswordHash())) {
            throw ApiException.unauthorized("Invalid email or password");
        }
        return new UserDtos.AuthResponse(jwt.issue(user.getId()), UserDtos.UserView.of(user));
    }

    public User get(String userId) {
        return users.findById(userId)
                .orElseThrow(() -> ApiException.unauthorized("User no longer exists"));
    }

    /** The user's IANA timezone (default Asia/Kolkata). */
    public String timezone(String userId) {
        Settings s = get(userId).getSettings();
        return s == null || s.timezone() == null ? UserTime.DEFAULT_TIMEZONE : s.timezone();
    }

    public UserDtos.UserView updateSettings(String userId, UserDtos.SettingsPatch patch) {
        User user = get(userId);
        Settings cur = user.getSettings() == null ? Settings.defaults(UserTime.DEFAULT_TIMEZONE) : user.getSettings();
        String timezone = cur.timezone();
        double speechRate = cur.speechRate();
        String voiceName = cur.voiceName();
        String theme = cur.theme();
        String reminderTime = cur.reminderTime();

        if (patch.has("timezone")) {
            if (!UserTime.isValidZone(patch.getTimezone())) {
                throw ApiException.validation("timezone", "must be a valid IANA timezone");
            }
            timezone = patch.getTimezone();
        }
        if (patch.has("speechRate")) {
            Double r = patch.getSpeechRate();
            if (r == null || r < 0.6 || r > 1.2) {
                throw ApiException.validation("speechRate", "must be between 0.6 and 1.2");
            }
            speechRate = r;
        }
        if (patch.has("voiceName")) {
            String v = patch.getVoiceName();
            if (v != null && v.length() > 200) {
                throw ApiException.validation("voiceName", "is too long");
            }
            voiceName = v == null || v.isBlank() ? null : v;
        }
        if (patch.has("theme")) {
            if (patch.getTheme() == null || !THEMES.contains(patch.getTheme())) {
                throw ApiException.validation("theme", "must be light, dark or system");
            }
            theme = patch.getTheme();
        }
        if (patch.has("reminderTime")) {
            String t = patch.getReminderTime();
            if (t != null && !isValidTime(t)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, ErrorCode.VALIDATION_FAILED,
                        "reminderTime must be HH:mm", Map.of("reminderTime", "must be HH:mm"));
            }
            reminderTime = t;
        }
        Settings next = new Settings(timezone, speechRate, voiceName, theme, reminderTime);
        users.updateSettings(userId, next);
        user.setSettings(next);
        return UserDtos.UserView.of(user);
    }

    private static boolean isValidTime(String t) {
        if (!HH_MM.matcher(t).matches()) {
            return false;
        }
        try {
            LocalTime.parse(t);
            return true;
        } catch (DateTimeParseException e) {
            return false;
        }
    }
}
