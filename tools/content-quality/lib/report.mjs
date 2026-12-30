// Markdown rendering for a content-quality report (spec 08 §5). Aggregates only.

const pct = (x) => `${Math.round(x * 100)}%`;
const esc = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');

function target(f) {
  if (f.targetType === 'word') return `word \`${f.wordId}\``;
  if (f.itemId) return `\`${f.exerciseId}\` / \`${f.itemId}\``;
  return `\`${f.exerciseId}\``;
}

function evidenceLines(f) {
  const e = f.evidence;
  const lines = [];
  if (e.prompt) lines.push(`- Prompt: "${esc(e.prompt)}"`);
  if (e.distribution) {
    lines.push('', '| Option | Picks | Share | Key |', '|---|---:|---:|:---:|');
    for (const d of e.distribution) lines.push(`| ${esc(d.option)} | ${d.picks} | ${pct(d.rate)} | ${d.correct ? '✓' : ''} |`);
    if (e.unknown) lines.push('', `- ${e.unknown} answer(s) could not be mapped to an option.`);
  }
  if (f.code === 'DICTATION_VARIANT') {
    lines.push(`- Accepted now: ${e.accepted.map((a) => `"${esc(a)}"`).join(', ')}`);
    lines.push(`- Variant: "${esc(e.variant)}", typed by ${e.users} learners · similarity ${e.similarity}`);
  }
  if (f.code === 'EXERCISE_TOO_HARD') lines.push(`- First-try pass rate ${pct(e.passRate)} · mean score ${e.meanScore} · ${e.level} ${e.type}`);
  if (f.code === 'WRITING_CRITERION_LOW') {
    lines.push(`- Criterion means: ${Object.entries(e.means).map(([k, v]) => `${k} ${pct(v)}`).join(' · ')}`);
  }
  if (f.targetType === 'word') {
    lines.push(`- Word: **${esc(e.word)}**${e.translation ? ` = ${esc(e.translation)}` : ''}`);
    if (e.altTranslations) lines.push(`- altTranslations: ${e.altTranslations.length ? e.altTranslations.map(esc).join(', ') : '(none)'}`);
    if (e.pronunciationHint) lines.push(`- pronunciationHint: ${esc(e.pronunciationHint)}`);
    if (e.meanAccuracy != null) lines.push(`- Mean recent accuracy: ${pct(e.meanAccuracy)}`);
    const modes = Object.entries(e.modes ?? {});
    if (modes.length) {
      lines.push('', '| Mode | Answers | Accuracy | Near misses |', '|---|---:|---:|---:|');
      for (const [m, s] of modes) lines.push(`| ${m} | ${s.answers} | ${pct(s.accuracy)} | ${pct(s.almostRate)} |`);
    }
  }
  return lines;
}

export function renderMarkdown(report) {
  const { totals, window, contentVersion, findings } = report;
  const out = [
    `# Content-quality report · ${window.to}`,
    '',
    `Content version **${contentVersion}** · answers from ${window.from} to ${window.to} (${window.days} days) · ` +
      `first attempts only · sample gate ${report.config.minUsers} learners. Spec: \`docs/specs/08-content-quality.md\`.`,
    '',
    `| Learners | First attempts | Exercises with data | Below sample gate | Items checked | Words checked | Suppressed |`,
    `|---:|---:|---:|---:|---:|---:|---:|`,
    `| ${totals.learners} | ${totals.firstAttempts} | ${totals.exercisesWithData} | ${totals.exercisesBelowSampleGate} | ${totals.itemsEvaluated} | ${totals.wordsEvaluated} | ${totals.suppressed} |`,
    '',
  ];
  if (!report.enoughData) {
    out.push('**Not enough data yet.** No exercise or word reached the sample gate, so nothing was judged. No PR.');
    return out.join('\n') + '\n';
  }
  if (!findings.length) {
    out.push('**No findings.** Everything that reached the sample gate looks healthy.');
    return out.join('\n') + '\n';
  }
  out.push('## Summary', '', '| # | Severity | Code | Target | Learners | Rate | Status |', '|---:|---|---|---|---:|---:|---|');
  findings.forEach((f, i) => out.push(`| ${i + 1} | ${f.severity} | \`${f.code}\` | ${target(f)} | ${f.n} | ${pct(f.rate)} | ${f.status} |`));
  out.push('');
  findings.forEach((f, i) => {
    out.push(`## ${i + 1}. ${f.code} · ${target(f)}`, '', `Key \`${f.key}\` · ${f.severity} · ${f.status}`, '', f.summary, '', ...evidenceLines(f), '');
  });
  return out.join('\n') + '\n';
}
