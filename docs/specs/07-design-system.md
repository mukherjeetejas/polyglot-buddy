# 07 · Design system: "Fahrplan" (timetable)

## Direction
Warm, editorial and calm, like a well-made German print timetable meeting a modern
app. **Not** the generic purple-gradient SaaS look. Signature idea: **the 100-day track is
a rail line** (stations, line colors per level, a small train marker at "today").
Typography does most of the work; color is used to carry meaning (levels, articles, scores).

## Tokens (`frontend/src/styles/tokens.css`, CSS variables; Tailwind theme reads them)
```css
:root {
  --paper: #F6F1E7;  --paper-2: #EFE7D8;  --card: #FFFDF8;
  --ink: #1B1A17;    --ink-2: #4A463E;    --ink-3: #8A8478;   --rule: #DCD3C2;
  --signal: #E2462C;   /* primary accent: CTAs, today marker */
  --senf: #E3A93B;     /* streak, XP */
  --tanne: #2F5D50;    /* success, mastered */
  --line-easy: #2F7D6D;  --line-medium: #D98A1E;  --line-hard: #B8352A;   /* track lines per level */
  --der: #2B6CB0;  --die: #C53B3B;  --das: #2F855A;                      /* article colors */
  --radius: 14px; --radius-lg: 22px;
  --shadow: 0 1px 0 rgba(27,26,23,.04), 0 8px 24px -12px rgba(27,26,23,.18);
}
[data-theme="dark"] {
  --paper: #14130F; --paper-2: #1C1B16; --card: #201F1A;
  --ink: #F3EEE3; --ink-2: #C9C2B3; --ink-3: #8D877A; --rule: #34322B;
  --signal: #FF6A4D; --senf: #F0BC55; --tanne: #5FA897;
}
```
Score colors: < 50 `--die`, 50–69 `--senf`, ≥ 70 `--tanne`.

Dark-mode additions (so colored text keeps AA contrast on dark cards):
```css
[data-theme="dark"] {
  --der: #7AAEEB; --die: #F0837B; --das: #66C08F;
  --line-easy: #4FA796; --line-medium: #E9A23F; --line-hard: #E2665A;
}
```
Derived helper tokens (both themes): `--on-signal` (text on signal buttons), `--ink-3-text` (a darker
`--ink-3` for small text that must pass AA), `--signal-ink` (an AA-safe `--signal` for button fills and
small signal-colored text), `--shadow-lift` (popovers, sheets) and `--grain` (the paper noise).

```css
:root {
  --on-signal: #FFFDF8;
  --ink-3-text: #67615A;  /* >= 4.5:1 on --paper, --paper-2, --card and the tint surfaces */
  --signal-ink: #BE3720;  /* 5.5:1 under --on-signal; >= 4.5:1 as text on --paper, --paper-2, --card */
  /* Text-safe status/article/level colors: >= 4.6:1 on --paper, --paper-2, --card and 11-22% tints */
  --senf-ink: #816022;  --die-ink: #B93737;  --der-ink: #2A69AB;  --das-ink: #29744E;
  --line-easy-ink: #2B7263;  --line-medium-ink: #8F5B14;
}
[data-theme="dark"] {
  --on-signal: #14130F;
  --ink-3-text: #A39D90;  /* >= 6.1:1 on dark paper/card */
  --signal-ink: #FF6A4D;  /* same as --signal: 6.6:1 under --on-signal */
  /* The dark base colors already pass as text, so the -ink tokens equal them */
  --senf-ink: #F0BC55;  --die-ink: #F0837B;  --der-ink: #7AAEEB;  --das-ink: #66C08F;
  --line-easy-ink: #4FA796;  --line-medium-ink: #E9A23F;
}
```
Usage rule: `--ink-3`, `--signal`, `--senf`, `--der`/`--die`/`--das` and the `--line-*` colors stay for
icons, borders, rules, strokes, bars, dots, rings, chart lines and other decoration. Text uses the
matching text-safe token: `--ink-3-text`, `--signal-ink`, `--senf-ink`, `--der-ink`/`--die-ink`/`--das-ink`
(article-colored nouns and chips, error messages), `--line-easy-ink`/`--line-medium-ink` (level labels).
`--signal-ink` is required below large-text size (24px, or 18.66px bold); the other `-ink` tokens are used
for all text so colors stay consistent. `--tanne` (>= 6.1:1) and `--line-hard` (>= 4.7:1) already pass as
text. Score colors follow the same split: rings and bars use the base colors, score numbers use the `-ink`
colors (< 50 `--die-ink`, 50–69 `--senf-ink`, >= 70 `--tanne`).
Primary buttons fill with `--signal-ink`; `--signal` remains the brand red for the today marker, logo,
focus rings, progress bars and display-size type.

## Type
- Display / headings: **Fraunces** (variable; opsz 72–144 for hero, weight 600). Slightly soft (`SOFT` 50).
- UI: **Manrope** 400/500/700.
- Reading passages & German examples: **Source Serif 4**, 19px/1.65 on desktop.
- IPA: **Noto Sans** (covers IPA glyphs), in `--ink-2`, letter-spacing .02em.
- Numbers (scores, XP, day counts): Manrope with `font-variant-numeric: tabular-nums`.
Load via Google Fonts with `display=swap`; preconnect.

## Layout
- Desktop: a 240px left rail nav (logo wordmark "Wortweg" in Fraunces, items: Heute, Fahrplan,
  Wörter, Übungen, Fortschritt, Einstellungen; English labels in small caps beneath), and
  content max-width 1120px.
- Mobile (< 768px): bottom tab bar with 5 icons (Lucide), and a large tap area (≥ 44px).
- 8px spacing grid. Cards on `--card` with a 1px `--rule` border and `--shadow`; no heavy gradients.
- Subtle paper grain on the body background (an SVG noise data URI at 3% opacity).

## Key screens
1. **Landing**: big Fraunces headline "100 Tage. Ein Weg. Deutsch." with an animated rail line
   drawing itself (SVG stroke-dashoffset) through 100 dots; three feature tiles; CTA.
2. **Heute (dashboard)**: hero card "Tag 12 · Im Restaurant" with a signal-red CTA "Lektion starten";
   streak flame + XP chip (senf); words ring (LEARNING / REVIEW / MASTERED); "Schwache Wörter" list
   with last-5 dot strips; a skills card with 4 horizontal bars; a 12-week heatmap (paper → tanne).
3. **Fahrplan (track)**: vertical (mobile) / serpentine (desktop) rail line SVG, 100 station
   nodes; line segments colored by level; completed = filled node with a score below; today =
   pulsing signal ring + small train icon; locked = hollow node, muted; "unlocks tomorrow" = dashed ring
   with a tooltip. Click → lesson sheet (title, objectives, word count, exercise types).
4. **Lesson player**: full-screen focus mode, top progress bar split into the 5 steps, Esc to exit
   (with a confirm). New-word cards: large lemma with an article-colored article, IPA under it,
   ▶ / ▶ slow buttons, example sentence in the serif font, flip for English.
5. **Vocab practice**: one item per screen, keyboard first (Enter submits, 1–4 picks options,
   Space replays audio). Feedback: a slide-up panel tinted green/senf/red with the right answer.
   On-screen umlaut buttons `ä ö ü ß` under every text input.
6. **Word browser**: dense table on desktop / cards on mobile; article color chip; status pill;
   last-5 dots.
7. **Exercise players**: reading in a two-column layout (passage left, questions right; stacked on mobile);
   listening with a big round play button + slow + replay count; writing with a live word
   counter, required-word chips that tick off as they're used, and a results view with
   inline corrections (strikethrough red → green insert) when AI feedback exists.
8. **Results**: score as a large tabular number with a ring; confetti only on first-time pass (subtle, 1 s).
9. **Certificate (day 100)**: printable, Fraunces, the user's name, a rail line ending in a "B1" station.
10. **Erste Schritte (beginner start, F7)**: page header "Erste Schritte · Complete beginner?"; a numbered
    TL;DR card (rail-style numbered dots in `--signal`); four word groups as compact cards (lemma with
    article colour, English, sound-it-out hint, ▶ / slow, example in the serif font); a quick-check card that
    reuses the vocab-practice feedback tints. The dashboard banner is a slim `tint-senf` card with a
    "Start here" button and a dismiss ×.

## Motion
Framer Motion; 150–250 ms; ease `[0.2, 0.8, 0.2, 1]`. Page transitions: fade + 8px rise.
Respect `prefers-reduced-motion` (disable the line-drawing and confetti).

## Accessibility
Contrast AA for all text; focus rings 2px `--signal` with offset; all audio buttons
labelled; color is never the only signal (article chips also show the text der/die/das;
score colors come with numbers). German inputs have `lang="de"`, `autocapitalize="off"` and `spellcheck="false"`
(in vocab and writing alike: browser spellcheck would give away answers).

## Microcopy
UI in English with German accents: section headings in German with English subtitles
(e.g. "Schwache Wörter · words to revisit"). Tone: warm, short, encouraging, never cutesy.
