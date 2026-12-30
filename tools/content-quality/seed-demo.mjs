#!/usr/bin/env node
// Writes the synthetic test fixture (planted content problems) into a SEPARATE demo database so the
// /content-quality loop can be tried before real learners exist:
//
//   node tools/content-quality/seed-demo.mjs            # → database wortweg_cq_demo
//   node tools/content-quality/analyze.mjs --db wortweg_cq_demo --stdout
//   /content-quality --dry-run --db wortweg_cq_demo     # in Claude Code
//
// It refuses to touch the real `wortweg` database. Dates are shifted so the data is always "recent".

import { MongoClient } from 'mongodb';
import { buildFixture, NOW } from './test/fixtures.mjs';

const uri = process.argv[2] ?? 'mongodb://localhost:27017';
const dbName = process.argv[3] ?? 'wortweg_cq_demo';
if (dbName === 'wortweg') {
  console.error('Refusing to write synthetic answers into the real wortweg database.');
  process.exit(1);
}

const shift = Date.now() - NOW.getTime();
const at = (d) => (d ? new Date(new Date(d).getTime() + shift) : d);
const { attempts, wordProgress } = buildFixture();

const client = await MongoClient.connect(uri, { serverSelectionTimeoutMS: 5000 });
const db = client.db(dbName);
await db.dropDatabase();
await db.collection('exercise_attempts').insertMany(attempts.map((a) => ({ ...a, submittedAt: at(a.submittedAt) })));
await db.collection('word_progress').insertMany(wordProgress.map((p) => ({ ...p, lastSeenAt: at(p.lastSeenAt) })));
await client.close();
console.log(`Seeded ${dbName}: ${attempts.length} attempts, ${wordProgress.length} word_progress docs (synthetic).`);
