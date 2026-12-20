import { Platform } from 'react-native';
import { stripHtml } from '@/utils/text';

export const WEBVIEW_SPEECH_MESSAGE_TYPE = 'tts-text';

export const WEBVIEW_SPEECH_SCRIPT = `(function() {
  function textOf(el) {
    return ((el && (el.innerText || el.textContent)) || '').replace(/\\s+/g, ' ').trim();
  }
  var article = document.querySelector('article');
  var main = document.querySelector('main');
  var text = textOf(article) || textOf(main) || textOf(document.body);
  window.ReactNativeWebView.postMessage(JSON.stringify({ type: '${WEBVIEW_SPEECH_MESSAGE_TYPE}', text: text }));
  true;
})();`;

export function parseWebViewSpeechMessage(data: string): string | null {
  try {
    const parsed = JSON.parse(data) as { type?: unknown; text?: unknown };
    if (
      parsed &&
      parsed.type === WEBVIEW_SPEECH_MESSAGE_TYPE &&
      typeof parsed.text === 'string'
    ) {
      return parsed.text.replace(/\s+/g, ' ').trim();
    }
  } catch {
    return null;
  }
  return null;
}

async function fetchPageHtml(pageUrl: string): Promise<string | null> {
  try {
    if (Platform.OS === 'web') {
      const params = new URLSearchParams({ url: pageUrl });
      const response = await fetch(`/api/feed/fetch?${params.toString()}`);
      if (!response.ok) return null;
      const payload = (await response.json()) as {
        status?: number;
        body?: string;
      };
      if ((payload.status ?? 500) >= 400 || !payload.body) return null;
      return payload.body;
    }

    const response = await fetch(pageUrl, {
      headers: { Accept: 'text/html,application/xhtml+xml,*/*' },
      redirect: 'follow',
    });
    if (!response.ok) return null;
    return await response.text();
  } catch {
    return null;
  }
}

export async function fetchPageSpeechText(pageUrl: string): Promise<string> {
  const html = await fetchPageHtml(pageUrl);
  return stripHtml(html);
}
