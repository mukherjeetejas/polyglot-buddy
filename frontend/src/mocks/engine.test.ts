import { describe, expect, it } from 'vitest';
import { applyAnswer, checkVocab, dictationScore, isWeak, recentAccuracy, statusOf, type SeedWord, type WP } from './engine';

const mutter: SeedWord = {
  id: 'w1', level: 'EASY', theme: 'family', lemma: 'Mutter', article: 'die', partOfSpeech: 'NOUN', plural: 'die Mütter',
  forms: ['Mutter'], translation: 'mother', altTranslations: ['mom'], ipa: '', pronunciationHint: '', exampleDe: '', exampleEn: '', introducedOnDay: 6,
};
const tschuess: SeedWord = { ...mutter, id: 'w2', lemma: 'Tschüss', article: null, partOfSpeech: 'PHRASE', translation: 'bye' };

describe('mock answer checking (06 §4)', () => {
  it('accepts exact and umlaut-folded answers', () => {
    expect(checkVocab(mutter, 'EN_TO_DE_TYPE', 'die Mutter')).toMatchObject({ correct: true, almost: false });
    expect(checkVocab(tschuess, 'EN_TO_DE_TYPE', 'tschuess')).toMatchObject({ correct: true, almost: true, note: 'Use ä/ö/ü/ß' });
  });
  it('rejects a noun without or with the wrong article', () => {
    expect(checkVocab(mutter, 'EN_TO_DE_TYPE', 'Mutter')).toMatchObject({ correct: false, note: 'Article: die' });
    expect(checkVocab(mutter, 'EN_TO_DE_TYPE', 'der Mutter')).toMatchObject({ correct: false, note: 'Article: die' });
  });
  it('treats one typo on longer targets as almost', () => {
    expect(checkVocab(tschuess, 'LISTEN_TYPE', 'Tschüs')).toMatchObject({ correct: true, almost: true });
  });
});

describe('Leitner and weak words', () => {
  const fresh = (): WP => ({ wordId: 'w1', box: 0, dueAt: '', history: [], consecutiveWrong: 0, introducedAt: '', timesSeen: 0, timesCorrect: 0, mastered: false });
  it('weights the last 5 by recency', () => {
    expect(recentAccuracy([{ at: '', correct: true, almost: false, mode: 'ARTICLE' }, { at: '', correct: false, almost: false, mode: 'ARTICLE' }])).toBeCloseTo(1 / 1.8);
  });
  it('a word answered wrong 3 times in a row is weak (AC5)', () => {
    const p = fresh();
    for (let i = 0; i < 3; i++) applyAnswer(p, false, false, 'EN_TO_DE_TYPE', new Date());
    expect(isWeak(p)).toBe(true);
    expect(p.box).toBe(1);
    expect(statusOf(p)).toBe('LEARNING');
  });
});

describe('dictation scoring', () => {
  it('scores token similarity with umlaut leniency', () => {
    expect(dictationScore('Ich heiße Anna.', ['Ich heiße Anna.'])).toBe(1);
    expect(dictationScore('Ich heisse Anna', ['Ich heiße Anna.'])).toBeGreaterThanOrEqual(0.9);
    expect(dictationScore('Ich bin Anna', ['Ich heiße Anna.'])).toBeCloseTo(2 / 3);
  });
});
