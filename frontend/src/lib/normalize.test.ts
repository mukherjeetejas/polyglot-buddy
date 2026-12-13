import { describe, expect, it } from 'vitest';
import type { Word } from '@/types/api';
import { buildFormIndex, containsWord, countSentences, countWords, foldUmlauts, insertAtCursor, lookupToken, normalize, tokenize } from './normalize';

const w = (p: Partial<Word>): Word => ({
  id: 'w',
  level: 'EASY',
  theme: 't',
  lemma: 'x',
  article: null,
  partOfSpeech: 'NOUN',
  plural: null,
  translation: 'x',
  altTranslations: [],
  ipa: '',
  pronunciationHint: '',
  exampleDe: '',
  exampleEn: '',
  introducedOnDay: 1,
  ...p,
});

describe('normalize', () => {
  it('trims, collapses spaces, lowercases and strips punctuation', () => {
    expect(normalize('  Wie   heißt du?! ')).toBe('wie heißt du');
    expect(normalize('„Hallo“, Anna.')).toBe('hallo anna');
  });
  it('folds umlauts', () => {
    expect(foldUmlauts('Tschüss, schön, Mädchen, Straße')).toBe('Tschuess, schoen, Maedchen, Strasse');
  });
});

describe('counting', () => {
  it('counts words and sentences', () => {
    expect(countWords('Hallo! Ich bin Ravi.  Wie heißt du?')).toBe(7);
    expect(countWords('  ')).toBe(0);
    expect(countSentences('Hallo! Ich bin Ravi. Wie heißt du?')).toBe(3);
    expect(countSentences('Hallo')).toBe(1);
  });
});

describe('tokenize', () => {
  it('keeps every character and marks words', () => {
    const t = tokenize('Ich heiße Anna.');
    expect(t.map((x) => x.text).join('')).toBe('Ich heiße Anna.');
    expect(t.filter((x) => x.isWord).map((x) => x.text)).toEqual(['Ich', 'heiße', 'Anna']);
  });
});

describe('reading word index', () => {
  const words = [
    w({ id: 'heissen', lemma: 'heißen', partOfSpeech: 'VERB' }),
    w({ id: 'name', lemma: 'Name', article: 'der', plural: 'die Namen' }),
    w({ id: 'forms', lemma: 'sein', partOfSpeech: 'VERB', ...({ forms: ['bin', 'bist', 'ist'] } as object) }),
  ];
  const idx = buildFormIndex(words);
  it('matches lemma, plural and derived verb forms', () => {
    expect(lookupToken(idx, 'Name')?.id).toBe('name');
    expect(lookupToken(idx, 'Namen')?.id).toBe('name');
    expect(lookupToken(idx, 'heiße')?.id).toBe('heissen');
    expect(lookupToken(idx, 'heißt')?.id).toBe('heissen');
  });
  it('uses optional forms when the server sends them', () => {
    expect(lookupToken(idx, 'bin')?.id).toBe('forms');
  });
  it('ignores unknown words', () => {
    expect(lookupToken(idx, 'Fahrrad')).toBeUndefined();
  });
});

describe('containsWord (required-word chips, display only)', () => {
  it('is case-insensitive and umlaut-folded', () => {
    expect(containsWord('Mein name ist Ravi.', 'Name')).toBe(true);
    expect(containsWord('Tschuess!', 'Tschüss')).toBe(true);
    expect(containsWord('Ich heiße Ravi.', 'heißen', w({ lemma: 'heißen', partOfSpeech: 'VERB' }))).toBe(true);
    expect(containsWord('Guten Tag.', 'Hallo')).toBe(false);
  });
});

describe('insertAtCursor', () => {
  it('inserts at the caret and replaces a selection', () => {
    expect(insertAtCursor('Mdchen', 1, 1, 'ä')).toEqual({ value: 'Mädchen', caret: 2 });
    expect(insertAtCursor('Strasse', 4, 6, 'ß')).toEqual({ value: 'Straße', caret: 5 });
    expect(insertAtCursor('abc', null, null, 'ü')).toEqual({ value: 'abcü', caret: 4 });
  });
});
