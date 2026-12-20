import {
  parseWebViewSpeechMessage,
  WEBVIEW_SPEECH_MESSAGE_TYPE,
} from '@/utils/webViewSpeech';

describe('parseWebViewSpeechMessage', () => {
  it('reads page text from a WebView speech message', () => {
    expect(
      parseWebViewSpeechMessage(
        JSON.stringify({
          type: WEBVIEW_SPEECH_MESSAGE_TYPE,
          text: '  First sentence.\n\nSecond sentence.  ',
        })
      )
    ).toBe('First sentence. Second sentence.');
  });

  it('ignores unrelated WebView messages', () => {
    expect(parseWebViewSpeechMessage('not-json')).toBeNull();
    expect(
      parseWebViewSpeechMessage(JSON.stringify({ type: 'other', text: 'Hello' }))
    ).toBeNull();
  });
});
