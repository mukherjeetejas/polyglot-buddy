#!/usr/bin/env node
// Content-quality analyzer CLI (docs/specs/08-content-quality.md).
// Reads content from content/seed and answers from MongoDB (read-only), writes
// docs/reviews/content-quality/<date>.{json,md}. Aggregates only.
//
//   node tools/content-quality/analyze.mjs [--uri mongodb://localhost:27017] [--db wortweg]
//        [--date YYYY-MM-DD] [--out docs/reviews/content-quality] [--window 28] [--min-users 8] [--stdout]
//        [--always-write]   (by default no files are written when there is nothing to review)
//
// Exit codes: 0 report written · 2 MongoDB unreachable · 1 other error.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoClient } from 'mongodb';
import { analyze } from './lib/analyze.mjs';
import { renderMarkdown } from './lib/report.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const SEED = path.join(ROOT, 'content/seed');

function args(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const k = a.slice(2);
    const v = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true;
    out[k] = v;
  }
  return out;
}

const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const list = (j, key) => (Array.isArray(j) ? j : j[key]);

function loadContent() {
  const manifest = readJson(path.join(SEED, 'manifest.json'));
  const exercises = [];
  const words = [];
  for (const f of manifest.files) {
    const j = readJson(path.join(SEED, f));
    if (f.startsWith('exercises/')) exercises.push(...list(j, 'exercises'));
    else if (f.startsWith('words/')) words.push(...list(j, 'words'));
  }
  return { manifest, exercises, words };
}

async function main() {
  const a = args(process.argv.slice(2));
  const uri = a.uri ?? process.env.MONGODB_URI ?? 'mongodb://localhost:27017/wortweg';
  let dbFromUri = '';
  try {
    dbFromUri = new URL(uri).pathname.slice(1);
  } catch {
    /* multi-host URI: fall back to --db or the default */
  }
  const dbName = a.db ?? (dbFromUri || 'wortweg');
  const date = a.date ?? new Date().toISOString().slice(0, 10);
  const outDir = path.resolve(ROOT, a.out ?? 'docs/reviews/content-quality');
  const reviewedPath = path.join(HERE, 'reviewed.json');
  const config = {};
  if (a.window) config.windowDays = Number(a.window);
  if (a['min-users']) config.minUsers = Number(a['min-users']);

  const { manifest, exercises, words } = loadContent();
  const reviewed = fs.existsSync(reviewedPath) ? readJson(reviewedPath) : {};

  let client;
  try {
    client = await MongoClient.connect(uri, { serverSelectionTimeoutMS: 5000 });
  } catch (e) {
    console.error(`MongoDB unreachable at ${uri}: ${e.message}`);
    process.exit(2);
  }
  const db = client.db(dbName);
  const projection = { userId: 1, exerciseId: 1, submittedAt: 1, answers: 1, score: 1, passed: 1, itemResults: 1, 'writingFeedback.rubric': 1 };
  const attempts = await db.collection('exercise_attempts').find({}, { projection }).toArray();
  const wordProgress = await db
    .collection('word_progress')
    .find({}, { projection: { wordId: 1, timesSeen: 1, recentAccuracy: 1, consecutiveWrong: 1, history: 1, lastSeenAt: 1 } })
    .toArray();
  await client.close();

  const now = a.date ? new Date(`${date}T23:59:59Z`) : new Date();
  const result = analyze({ exercises, words, attempts, wordProgress, reviewed, now, config });
  const report = { generatedAt: new Date().toISOString(), contentVersion: manifest.version, database: dbName, ...result };

  const md = renderMarkdown(report);
  // Nothing to review → write no files, so a thin-data week leaves the working tree clean (spec 08 §5).
  const nothing = !report.enoughData || report.findings.length === 0;
  if (a.stdout) {
    process.stdout.write(md);
  } else if (!nothing || a['always-write']) {
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, `${date}.json`), JSON.stringify(report, null, 2) + '\n');
    fs.writeFileSync(path.join(outDir, `${date}.md`), md);
  }
  const counts = report.findings.reduce((m, f) => ((m[f.severity] = (m[f.severity] ?? 0) + 1), m), {});
  console.error(
    `content-quality: ${report.findings.length} finding(s) ${JSON.stringify(counts)} · enoughData=${report.enoughData} · ` +
      `${report.totals.learners} learners · ${report.totals.firstAttempts} first attempts` +
      (a.stdout ? '' : nothing && !a['always-write'] ? ' · nothing to review, no files written' : ` · wrote ${path.relative(ROOT, path.join(outDir, date))}.{json,md}`),
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
