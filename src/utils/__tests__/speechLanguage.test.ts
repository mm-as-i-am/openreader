import {
  availableSpeechLanguages,
  detectArticleLanguage,
  isSpeechLanguageAvailable,
  pickSpeechVoice,
  EUROPEAN_TTS_LANGUAGES,
  POPULAR_TTS_LANGUAGES,
  ttsDropdownLanguages,
} from '@/utils/speechLanguage';

describe('detectArticleLanguage', () => {
  it('detects English article text', () => {
    expect(
      detectArticleLanguage(
        'The council said that the outage was caused by a failed update and the service is still down.'
      )
    ).toBe('en');
  });

  it('detects German article text', () => {
    expect(
      detectArticleLanguage(
        'Der Rat teilte mit, dass die Störung durch ein fehlgeschlagenes Update verursacht wurde und der Dienst nicht läuft.'
      )
    ).toBe('de');
  });
});

describe('pickSpeechVoice', () => {
  it('picks a voice matching the language prefix', () => {
    expect(
      pickSpeechVoice(
        [
          { identifier: 'en-voice', language: 'en-US' },
          { identifier: 'de-voice', language: 'de-DE' },
        ],
        'de'
      )
    ).toBe('de-voice');
  });

  it('matches Norwegian Bokmal voices for no, nb, and nn', () => {
    expect(
      pickSpeechVoice([{ identifier: 'nb-voice', language: 'nb-NO' }], 'no')
    ).toBe('nb-voice');
  });
});

describe('availableSpeechLanguages', () => {
  it('returns unique ISO language codes', () => {
    expect(
      availableSpeechLanguages([
        { language: 'en-US' },
        { language: 'en-GB' },
        { language: 'de-DE' },
      ])
    ).toEqual(['de', 'en']);
  });
});

describe('isSpeechLanguageAvailable', () => {
  it('is false when the selected language has no device voice', () => {
    expect(isSpeechLanguageAvailable('de', ['en'])).toBe(false);
    expect(isSpeechLanguageAvailable('en-US', ['en'])).toBe(true);
  });

  it('treats Norwegian no, nb, and nn as the same language', () => {
    expect(isSpeechLanguageAvailable('nb', ['no'])).toBe(true);
    expect(isSpeechLanguageAvailable('nn-NO', ['nb'])).toBe(true);
  });
});

describe('ttsDropdownLanguages', () => {
  it('offers the popular and European languages regardless of device voices', () => {
    const options = ttsDropdownLanguages('de');
    const expected = new Set([
      ...POPULAR_TTS_LANGUAGES,
      ...EUROPEAN_TTS_LANGUAGES,
    ]);
    expect(POPULAR_TTS_LANGUAGES).toHaveLength(30);
    expect(options).toHaveLength(expected.size);
    expect(options).toEqual(expect.arrayContaining([...expected]));
    expect(options).toContain('nl');
    expect(options).toContain('pl');
    expect(options).toContain('uk');
  });

  it('includes a selected language that is outside the dropdown list', () => {
    const options = ttsDropdownLanguages('yo');
    const expected = new Set([
      ...POPULAR_TTS_LANGUAGES,
      ...EUROPEAN_TTS_LANGUAGES,
    ]);
    expect(options).toHaveLength(expected.size + 1);
    expect(options).toContain('yo');
    expect(options).toEqual(expect.arrayContaining([...expected]));
  });
});

