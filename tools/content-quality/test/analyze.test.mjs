import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze } from '../lib/analyze.mjs';
import { renderMarkdown } from '../lib/report.mjs';
import { dictationScore, normalize } from '../lib/text.mjs';
import { buildFixture, NOW } from './fixtures.mjs';

const fx = buildFixture();
const run = (extra = {}) => analyze({ ...fx, now: NOW, ...extra });
const keys = (r) => r.findings.map((f) => f.key);
const find = (r, code, target) => r.findings.find((f) => f.code === code && f.key.includes(target));

test('text helpers mirror the backend', () => {
  assert.equal(normalize('  „Ich  heiße Anna!“ '), 'ich heiße anna');
  assert.equal(dictationScore('Ich heisse Anna', 'Ich heiße Anna.'), 0.9); // umlaut floor
  assert.equal(Math.round(dictationScore('Ich heiße Ana.', 'Ich heiße Anna.') * 100), 67);
});

test('finds every planted problem', () => {
  const r = run();
  const k = find(r, 'KEY_SUSPECT', 'rd-easy-01/q1');
  assert.ok(k, keys(r).join('\n'));
  assert.equal(k.n, 10);
  assert.equal(k.rate, 0.6);
  assert.equal(k.severity, 'high');
  assert.ok(find(r, 'AMBIGUOUS_OPTION', 'rd-easy-01/q3'));
  const d = find(r, 'DICTATION_VARIANT', 'ls-easy-01/i1');
  assert.ok(d);
  assert.equal(d.evidence.variant, 'Ich heiße Ana.');
  assert.equal(d.evidence.users, 4);
  assert.ok(find(r, 'EXERCISE_TOO_HARD', 'rd-easy-02'));
  const w = find(r, 'WRITING_CRITERION_LOW', 'wr-easy-01');
  assert.ok(w);
  assert.equal(w.evidence.criterion, 'required');
  assert.ok(find(r, 'WORD_WEAK_FOR_MANY', 'w-easy-003'));
  assert.ok(find(r, 'WORD_SPELLING_TRAP', 'w-easy-002'));
});

test('no false positives: healthy items, sample gate, retries and the old wave', () => {
  const r = run();
  // Exactly the planted set. rd-easy-02's q1–q3 are also KEY_SUSPECT: every learner picks the same wrong
  // option there, which is what a wrong key looks like.
  assert.deepEqual(keys(r).sort(), [
    'AMBIGUOUS_OPTION:rd-easy-01/q3',
    'DICTATION_VARIANT:ls-easy-01/i1#ich heiße ana',
    'EXERCISE_TOO_HARD:rd-easy-02',
    'KEY_SUSPECT:rd-easy-01/q1',
    'KEY_SUSPECT:rd-easy-02/q1',
    'KEY_SUSPECT:rd-easy-02/q2',
    'KEY_SUSPECT:rd-easy-02/q3',
    'WORD_SPELLING_TRAP:w-easy-002',
    'WORD_WEAK_FOR_MANY:w-easy-003',
    'WRITING_CRITERION_LOW:wr-easy-01#required',
  ]);
  assert.ok(!keys(r).some((k) => k.includes('rd-easy-01/q2')), 'q2 is healthy; the old failing wave is outside the window');
  assert.ok(!keys(r).some((k) => k.includes('rd-easy-03')), 'below the sample gate');
  assert.ok(!keys(r).some((k) => k.includes('w-easy-001')), 'healthy word');
  assert.equal(r.totals.exercisesBelowSampleGate, 1);
  // only first attempts count: 10 learners × 4 exercises + 5 = 45
  assert.equal(r.totals.firstAttempts, 45);
  assert.equal(find(r, 'KEY_SUSPECT', 'rd-easy-01/q1').n, 10);
});

test('high severity comes first', () => {
  const r = run();
  assert.equal(r.findings[0].code, 'KEY_SUSPECT');
  const rank = { high: 0, medium: 1, low: 2 };
  for (let i = 1; i < r.findings.length; i++) assert.ok(rank[r.findings[i - 1].severity] <= rank[r.findings[i].severity]);
});

test('NO_CHANGE suppresses a finding until it gets 10 points worse', () => {
  const key = find(run(), 'AMBIGUOUS_OPTION', 'rd-easy-01/q3').key; // rate 0.4
  const quiet = run({ reviewed: { [key]: { decision: 'NO_CHANGE', reason: 'defensible', at: '2026-12-20', rate: 0.35 } } });
  assert.ok(!keys(quiet).includes(key));
  assert.equal(quiet.totals.suppressed, 1);
  const back = run({ reviewed: { [key]: { decision: 'NO_CHANGE', reason: 'defensible', at: '2026-12-20', rate: 0.3 } } });
  assert.equal(back.findings.find((f) => f.key === key).status, 'RESURFACED');
});

test('answers before a fix are ignored for that exercise', () => {
  const key = find(run(), 'KEY_SUSPECT', 'rd-easy-01/q1').key;
  const r = run({ reviewed: { [key]: { decision: 'FIX', reason: 'wrong key', at: '2026-12-27', rate: 0.6, fixedAt: '2026-12-27T00:00:00Z' } } });
  assert.ok(!keys(r).some((k) => k.includes('rd-easy-01')), 'all rd-easy-01 attempts predate the fix');
});

test('output never contains user ids or writing texts', () => {
  const r = run();
  const json = JSON.stringify(r) + renderMarkdown({ ...r, contentVersion: fx.manifest.version });
  assert.ok(!/synthetic/.test(json), 'a userId leaked');
  assert.ok(!json.includes('Hallo …'), 'a writing text leaked');
});

test('thin data: says so instead of judging', () => {
  const r = analyze({ ...fx, attempts: fx.attempts.slice(0, 3), wordProgress: [], now: NOW });
  assert.equal(r.enoughData, false);
  assert.equal(r.findings.length, 0);
  assert.match(renderMarkdown({ ...r, contentVersion: '1.0.1' }), /Not enough data yet/);
});
