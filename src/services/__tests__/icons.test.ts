import { faviconUrl, isDuckDuckGoFaviconUrl } from '@/utils/urls';

describe('faviconUrl', () => {
  it('builds a DuckDuckGo ip3 URL from the host', () => {
    expect(faviconUrl('https://news.example/path/')).toBe(
      'https://icons.duckduckgo.com/ip3/news.example.ico'
    );
  });

  it('returns null for invalid input', () => {
    expect(faviconUrl(null)).toBeNull();
    expect(faviconUrl('not-a-url')).toBeNull();
  });
});

describe('isDuckDuckGoFaviconUrl', () => {
  it('detects DuckDuckGo favicon URLs and proxy paths', () => {
    expect(
      isDuckDuckGoFaviconUrl('https://icons.duckduckgo.com/ip3/news.example.ico')
    ).toBe(true);
    expect(
      isDuckDuckGoFaviconUrl(
        '/api/feed/icon?url=https%3A%2F%2Ficons.duckduckgo.com%2Fip3%2Fnews.example.ico'
      )
    ).toBe(true);
    expect(isDuckDuckGoFaviconUrl('https://news.example/favicon.ico')).toBe(false);
    expect(isDuckDuckGoFaviconUrl(null)).toBe(false);
  });
});
