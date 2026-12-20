export function isHttpUrl(value: string): boolean {
  const trimmed = value.trim().toLowerCase();
  return trimmed.startsWith('http://') || trimmed.startsWith('https://');
}

export function stripFeedPrefix(feedId: string): string {
  return feedId.startsWith('feed/') ? feedId.slice('feed/'.length) : feedId;
}

export function absoluteUrl(base: string, maybeRelative: string): string {
  try {
    return new URL(maybeRelative, base).toString();
  } catch {
    return maybeRelative;
  }
}

export function siteOrigin(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return null;
  }
}

/** DuckDuckGo ip3 favicon for a site or feed URL host. */
export function faviconUrl(siteUrl: string | null | undefined): string | null {
  if (!siteUrl) return null;
  try {
    const hostname = new URL(siteUrl).hostname;
    if (!hostname) return null;
    return `https://icons.duckduckgo.com/ip3/${hostname}.ico`;
  } catch {
    return null;
  }
}

/** True for a DuckDuckGo favicon URL or a local proxy path that fetches one. */
export function isDuckDuckGoFaviconUrl(value: string | null | undefined): boolean {
  if (!value) return false;
  if (value.includes('icons.duckduckgo.com')) return true;
  try {
    const parsed = new URL(value, 'https://local.invalid');
    if (parsed.hostname === 'icons.duckduckgo.com') return true;
    const inner = parsed.searchParams.get('url');
    return Boolean(inner && inner.includes('icons.duckduckgo.com'));
  } catch {
    return false;
  }
}
