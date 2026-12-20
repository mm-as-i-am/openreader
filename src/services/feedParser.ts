import { XMLParser } from 'fast-xml-parser';
import type { ParsedItemInput } from '@/db/items';
import { parseFeedDate } from '@/utils/dates';
import { absoluteUrl } from '@/utils/urls';
import { firstImageUrl, stripHtml, truncate } from '@/utils/text';

export type ParsedFeed = {
  title: string;
  siteUrl: string | null;
  description: string | null;
  iconUrl: string | null;
  items: ParsedItemInput[];
};

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text',
  isArray: (name) =>
    ['item', 'entry', 'link', 'category', 'author'].includes(name),
});

function asArray<T>(value: T | T[] | undefined | null): T[] {
  if (value == null) return [];
  return Array.isArray(value) ? value : [value];
}

function textOf(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (Array.isArray(value)) {
    for (const entry of value) {
      const text = textOf(entry);
      if (text) return text;
    }
    return '';
  }
  if (typeof value === 'object' && value !== null && '#text' in value) {
    return String((value as { '#text': unknown })['#text'] ?? '');
  }
  return '';
}

function pickLink(links: unknown, baseUrl: string): string | null {
  const list = asArray(links);
  if (!list.length) return null;

  for (const link of list) {
    if (typeof link === 'string') return absoluteUrl(baseUrl, link);
    if (link && typeof link === 'object') {
      const obj = link as Record<string, unknown>;
      const rel = String(obj['@_rel'] ?? 'alternate');
      const href = String(obj['@_href'] ?? obj['#text'] ?? '');
      if (href && (rel === 'alternate' || !obj['@_rel'])) {
        return absoluteUrl(baseUrl, href);
      }
    }
  }

  for (const link of list) {
    if (link && typeof link === 'object') {
      const href = String((link as Record<string, unknown>)['@_href'] ?? '');
      if (href) return absoluteUrl(baseUrl, href);
    }
  }
  return null;
}

function htmlDiscoveryLinks(html: string, pageUrl: string): string | null {
  const patterns = [
    /<link[^>]+type=["']application\/rss\+xml["'][^>]*>/i,
    /<link[^>]+type=["']application\/atom\+xml["'][^>]*>/i,
    /<link[^>]+type=["']application\/rdf\+xml["'][^>]*>/i,
  ];
  for (const pattern of patterns) {
    const tag = html.match(pattern)?.[0];
    const href = tag?.match(/href=["']([^"']+)["']/i)?.[1];
    if (href) return absoluteUrl(pageUrl, href);
  }
  const reverse = html.match(
    /<link[^>]+href=["']([^"']+)["'][^>]+type=["']application\/(rss|atom|rdf)\+xml["'][^>]*>/i
  );
  if (reverse?.[1]) return absoluteUrl(pageUrl, reverse[1]);
  return null;
}

export function discoverFeedUrlFromHtml(html: string, pageUrl: string): string | null {
  return htmlDiscoveryLinks(html, pageUrl);
}

function parseRss(channel: Record<string, unknown>, feedUrl: string): ParsedFeed {
  const siteUrl = pickLink(channel.link, feedUrl);
  const image =
    textOf((channel.image as Record<string, unknown> | undefined)?.url) ||
    textOf((channel['itunes:image'] as Record<string, unknown> | undefined)?.['@_href']) ||
    null;

  const items = asArray(channel.item).map((raw) => {
    const item = raw as Record<string, unknown>;
    const content =
      textOf(item['content:encoded']) ||
      textOf(item.content) ||
      textOf(item.description) ||
      '';
    const summarySource = textOf(item.description) || content;
    const guidRaw = textOf(item.guid);
    const guid =
      guidRaw ||
      textOf(item.link) ||
      textOf(item.title) ||
      String(parseFeedDate(textOf(item.pubDate)) ?? Math.random());
    const guidIsHttp = /^https?:\/\//i.test(guidRaw);
    const url =
      pickLink(item.link, feedUrl) ||
      (textOf(item.link) ? absoluteUrl(feedUrl, textOf(item.link)) : null) ||
      (guidIsHttp ? absoluteUrl(feedUrl, guidRaw) : null);
    const enclosure = item.enclosure as Record<string, unknown> | undefined;
    const enclosureUrl =
      enclosure && String(enclosure['@_type'] ?? '').startsWith('image/')
        ? String(enclosure['@_url'] ?? '')
        : '';
    const mediaThumb = item['media:thumbnail'] as Record<string, unknown> | undefined;
    const mediaThumbUrl = mediaThumb ? String(mediaThumb['@_url'] ?? '') : '';

    return {
      guid,
      title: stripHtml(textOf(item.title)) || 'Untitled',
      url,
      author: textOf(item.author) || textOf(item['dc:creator']) || null,
      summary: truncate(stripHtml(summarySource)),
      content: content || null,
      image_url:
        enclosureUrl ||
        mediaThumbUrl ||
        firstImageUrl(content) ||
        firstImageUrl(textOf(item.description)) ||
        null,
      published_at: parseFeedDate(textOf(item.pubDate) || textOf(item['dc:date'])),
    } satisfies ParsedItemInput;
  });

  return {
    title: stripHtml(textOf(channel.title)) || feedUrl,
    siteUrl,
    description: stripHtml(textOf(channel.description)) || null,
    iconUrl: image ? absoluteUrl(feedUrl, image) : null,
    items,
  };
}

function parseAtom(feed: Record<string, unknown>, feedUrl: string): ParsedFeed {
  const siteUrl = pickLink(feed.link, feedUrl);
  const icon =
    textOf(feed.icon) ||
    textOf(feed.logo) ||
    null;

  const items = asArray(feed.entry).map((raw) => {
    const entry = raw as Record<string, unknown>;
    const contentNode = entry.content ?? entry.summary;
    const content = textOf(contentNode);
    const summarySource = textOf(entry.summary) || content;
    const id = textOf(entry.id) || pickLink(entry.link, feedUrl) || textOf(entry.title);
    const authors = asArray(entry.author)
      .map((a) => textOf((a as Record<string, unknown>).name))
      .filter(Boolean);

    return {
      guid: id || String(parseFeedDate(textOf(entry.updated)) ?? Math.random()),
      title: stripHtml(textOf(entry.title)) || 'Untitled',
      url: pickLink(entry.link, feedUrl),
      author: authors[0] || null,
      summary: truncate(stripHtml(summarySource)),
      content: content || null,
      image_url: firstImageUrl(content),
      published_at: parseFeedDate(
        textOf(entry.published) || textOf(entry.updated)
      ),
    } satisfies ParsedItemInput;
  });

  return {
    title: stripHtml(textOf(feed.title)) || feedUrl,
    siteUrl,
    description: stripHtml(textOf(feed.subtitle)) || null,
    iconUrl: icon ? absoluteUrl(feedUrl, icon) : null,
    items,
  };
}

export function parseFeedXml(xml: string, feedUrl: string): ParsedFeed {
  const doc = parser.parse(xml);
  if (doc?.rss?.channel) {
    return parseRss(doc.rss.channel as Record<string, unknown>, feedUrl);
  }
  if (doc?.feed) {
    return parseAtom(doc.feed as Record<string, unknown>, feedUrl);
  }
  if (doc?.['rdf:RDF']) {
    const rdf = doc['rdf:RDF'] as Record<string, unknown>;
    const channel = (rdf.channel ?? rdf['rss:channel']) as Record<string, unknown>;
    if (channel) {
      const parsed = parseRss(
        {
          ...channel,
          item: rdf.item ?? rdf['rss:item'],
        },
        feedUrl
      );
      return parsed;
    }
  }
  throw new Error('unsupported_feed');
}
