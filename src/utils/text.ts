const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  rsquo: '\u2019',
  lsquo: '\u2018',
  rdquo: '\u201D',
  ldquo: '\u201C',
  mdash: '\u2014',
  ndash: '\u2013',
  hellip: '\u2026',
};

/** Decode numeric and common named HTML entities. Safe for plain titles. */
export function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : _;
    })
    .replace(/&#(\d+);/g, (_, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : _;
    })
    .replace(/&([a-z]+);/gi, (full, name: string) => {
      return NAMED_ENTITIES[name.toLowerCase()] ?? full;
    });
}

function attrValue(tag: string, name: string): string {
  const match =
    tag.match(new RegExp(`\\b${name}\\s*=\\s*"([^"]*)"`, 'i')) ||
    tag.match(new RegExp(`\\b${name}\\s*=\\s*'([^']*)'`, 'i'));
  return match?.[1]?.trim() ?? '';
}

function firstImageAltOrTitle(html: string): string {
  const tag = html.match(/<img\b[^>]*>/i)?.[0];
  if (!tag) return '';
  const alt = attrValue(tag, 'alt');
  if (alt) return decodeHtmlEntities(alt).replace(/\s+/g, ' ').trim();
  return decodeHtmlEntities(attrValue(tag, 'title')).replace(/\s+/g, ' ').trim();
}

export function stripHtml(html: string | null | undefined): string {
  if (!html) return '';
  const text = decodeHtmlEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/\s+/g, ' ')
    .trim();
  return text || firstImageAltOrTitle(html);
}

export function firstImageUrl(html: string | null | undefined): string | null {
  if (!html) return null;
  const match = html.match(/<img[^>]+src=["']([^"']+)["']/i);
  return match?.[1] ?? null;
}

export function allImageUrls(html: string | null | undefined): string[] {
  if (!html) return [];
  const urls: string[] = [];
  const re = /<img[^>]+src=["']([^"']+)["']/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html)) != null) {
    const src = match[1]?.trim();
    if (src && !urls.includes(src)) urls.push(src);
  }
  return urls;
}

export function rewriteHtmlImageSrcs(
  html: string,
  urlToLocal: Map<string, string>
): string {
  if (!urlToLocal.size) return html;
  return html.replace(/<img([^>]+)src=["']([^"']+)["']/gi, (full, before, src) => {
    const local = urlToLocal.get(src);
    if (!local) return full;
    return `<img${before}src="${local}"`;
  });
}

/** Light sanitize for offline full-page HTML. */
export function sanitizePageHtml(
  html: string,
  baseUrl: string,
  options?: { stripImages?: boolean }
): string {
  let out = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, '')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, '')
    .replace(/\son\w+=["'][^"']*["']/gi, '')
    .replace(/\son\w+=[^\s>]+/gi, '');

  if (options?.stripImages) {
    out = out.replace(/<img\b[^>]*>/gi, '');
  }

  const absolutizeAttr = (tag: string, attr: string) => {
    const re = new RegExp(`(<${tag}\\b[^>]*\\s${attr}=["'])([^"']+)(["'])`, 'gi');
    out = out.replace(re, (full, before, value, after) => {
      if (!value || value.startsWith('data:') || value.startsWith('blob:')) {
        return full;
      }
      try {
        return `${before}${new URL(value, baseUrl).toString()}${after}`;
      } catch {
        return full;
      }
    });
  };

  absolutizeAttr('a', 'href');
  absolutizeAttr('img', 'src');
  absolutizeAttr('source', 'src');

  const bodyMatch = out.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  if (bodyMatch?.[1]) {
    out = bodyMatch[1];
  }

  return out.trim();
}

export function truncate(text: string, max = 220): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trimEnd()}…`;
}
