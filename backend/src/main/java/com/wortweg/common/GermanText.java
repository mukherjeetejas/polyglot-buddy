package com.wortweg.common;

import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

/** Text helpers shared by the answer checker and the graders (06 §4, §5). Pure functions. */
public final class GermanText {

    /** {@code .,!?;:"'} from the spec plus typographic quotes used in the content. */
    private static final Pattern PUNCTUATION = Pattern.compile("[.,!?;:\"'„“”‚‘’«»]");
    private static final Pattern SPACES = Pattern.compile("\\s+");

    private GermanText() {
    }

    /** trim, collapse spaces, lowercase, remove punctuation. Keeps umlauts. */
    public static String normalize(String s) {
        if (s == null) {
            return "";
        }
        String out = PUNCTUATION.matcher(s).replaceAll("");
        out = SPACES.matcher(out.trim()).replaceAll(" ");
        return out.toLowerCase(Locale.GERMAN).trim();
    }

    /** Umlaut leniency: ä→ae, ö→oe, ü→ue, ß→ss (apply to normalized text). */
    public static String foldUmlauts(String s) {
        if (s == null) {
            return "";
        }
        return s.replace("ä", "ae").replace("ö", "oe").replace("ü", "ue").replace("ß", "ss")
                .replace("Ä", "Ae").replace("Ö", "Oe").replace("Ü", "Ue").replace("ẞ", "SS");
    }

    public static List<String> tokens(String normalized) {
        if (normalized == null || normalized.isBlank()) {
            return List.of();
        }
        return Arrays.asList(normalized.split(" "));
    }

    /** Character-level Levenshtein distance. */
    public static int levenshtein(String a, String b) {
        int[] prev = new int[b.length() + 1];
        int[] cur = new int[b.length() + 1];
        for (int j = 0; j <= b.length(); j++) {
            prev[j] = j;
        }
        for (int i = 1; i <= a.length(); i++) {
            cur[0] = i;
            for (int j = 1; j <= b.length(); j++) {
                int cost = a.charAt(i - 1) == b.charAt(j - 1) ? 0 : 1;
                cur[j] = Math.min(Math.min(cur[j - 1] + 1, prev[j] + 1), prev[j - 1] + cost);
            }
            int[] t = prev;
            prev = cur;
            cur = t;
        }
        return prev[b.length()];
    }

    /** Word-level Levenshtein distance. */
    public static int levenshtein(List<String> a, List<String> b) {
        int[] prev = new int[b.size() + 1];
        int[] cur = new int[b.size() + 1];
        for (int j = 0; j <= b.size(); j++) {
            prev[j] = j;
        }
        for (int i = 1; i <= a.size(); i++) {
            cur[0] = i;
            for (int j = 1; j <= b.size(); j++) {
                int cost = a.get(i - 1).equals(b.get(j - 1)) ? 0 : 1;
                cur[j] = Math.min(Math.min(cur[j - 1] + 1, prev[j] + 1), prev[j - 1] + cost);
            }
            int[] t = prev;
            prev = cur;
            cur = t;
        }
        return prev[b.size()];
    }
}
