# Content-quality loop

Every week this finds content that learners' answers suggest is wrong or unclear, gets `content-agent` to fix
it behind the validator, and opens a pull request for you to review. Spec:
[`docs/specs/08-content-quality.md`](../../docs/specs/08-content-quality.md).

```
answers in MongoDB ─▶ analyze.mjs ─▶ report (aggregates only) ─▶ /content-quality triage: FIX or NO_CHANGE
                                                                     │
                       PR on content-quality/<date> ◀─ validate.mjs ◀┴─ content-agent applies the FIXes
```

**What it flags** (first attempt per learner, at least 8 learners per item):

- **Wrong answer keys:** one wrong option is more popular than the correct one.
- **Misleading distractors:** a wrong option pulls many learners.
- **Dictation answers that may need accepting:** many learners type the same thing.
- **Exercises that are too hard.**
- **Unclear writing prompts.**
- **Words that are weak for most learners.**
- **Spelling traps.**

**Memory:** `reviewed.json` records every decision. A NO_CHANGE item is only raised again if it gets clearly
worse. A fixed item is judged only on answers given after the fix.

**Privacy:** reports, commits and PRs only ever contain counts and rates. They never include user ids, emails
or writing texts.

## Commands

```bash
npm --prefix tools/content-quality install
npm --prefix tools/content-quality test                     # 8 tests on planted problems
node tools/content-quality/analyze.mjs --stdout             # report from the real wortweg DB, no files written
```

In Claude Code:

```
/content-quality                                            # full run: report → fixes → PR
/content-quality --dry-run                                  # report + triage only
```

### Try it before you have learners

```bash
node tools/content-quality/seed-demo.mjs                    # synthetic answers → wortweg_cq_demo (never wortweg)
```

Then in Claude Code run `/content-quality --dry-run --db wortweg_cq_demo`. Demo runs never change content, and
their reports go to the gitignored `.demo-reports/` folder.

### Weekly schedule (Windows)

```powershell
gh auth login                                               # once, so the run can open PRs
powershell -File tools\content-quality\schedule.ps1         # Mondays 09:00; -Remove to undo, -RunNow to test
```

The task runs Claude Code headless (`run-weekly.ps1`) with a narrow tool allowlist and logs to `.logs/`. It never
merges and never pushes to `main`. With too little data it writes nothing and exits.
