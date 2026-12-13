import { describe, expect, it } from 'vitest';
import { germanVoices, isRecognitionSupported, isSpeechSupported, pickVoice } from './speech';

const v = (name: string, lang: string) => ({ name, lang, localService: true });

describe('pickVoice', () => {
  const voices = [v('English US', 'en-US'), v('Hedda', 'de-DE'), v('Google Deutsch', 'de-DE'), v('Anna', 'de-AT')];

  it('returns the chosen voice by name', () => {
    expect(pickVoice(voices, 'Hedda')?.name).toBe('Hedda');
  });
  it('prefers Google / Microsoft / Anna / Helena German voices', () => {
    expect(pickVoice(voices)?.name).toBe('Google Deutsch');
    expect(pickVoice([v('Hedda', 'de-DE'), v('Microsoft Katja', 'de-DE')])?.name).toBe('Microsoft Katja');
  });
  it('falls back to any German voice, and null when there is none', () => {
    expect(pickVoice([v('Hedda', 'de-DE'), v('Daniel', 'en-GB')])?.name).toBe('Hedda');
    expect(pickVoice([v('Daniel', 'en-GB')])).toBeNull();
  });
  it('ignores a stale preferred name', () => {
    expect(pickVoice(voices, 'Gone')?.name).toBe('Google Deutsch');
  });
  it('filters German voices including de_DE style tags', () => {
    expect(germanVoices([v('a', 'de_DE'), v('b', 'en-US')]).map((x) => x.name)).toEqual(['a']);
  });
});

describe('feature detection', () => {
  it('reports unsupported APIs in jsdom without throwing', () => {
    expect(typeof isSpeechSupported()).toBe('boolean');
    expect(isRecognitionSupported()).toBe(false);
  });
});
