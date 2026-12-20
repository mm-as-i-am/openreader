import { discoverFeedUrlFromHtml, parseFeedXml } from '@/services/feedParser';

const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Sample Feed</title>
    <link>https://example.com/</link>
    <description>Demo</description>
    <item>
      <title>First post</title>
      <guid>https://example.com/1</guid>
      <pubDate>Mon, 01 Jan 2024 12:00:00 GMT</pubDate>
      <description><![CDATA[<p>Hello <img src="https://example.com/a.png"></p>]]></description>
    </item>
  </channel>
</rss>`;

describe('parseFeedXml', () => {
  it('parses RSS channel and items', () => {
    const parsed = parseFeedXml(rss, 'https://example.com/feed.xml');
    expect(parsed.title).toBe('Sample Feed');
    expect(parsed.siteUrl).toBe('https://example.com/');
    expect(parsed.items).toHaveLength(1);
    expect(parsed.items[0]).toMatchObject({
      title: 'First post',
      guid: 'https://example.com/1',
      url: 'https://example.com/1',
      image_url: 'https://example.com/a.png',
    });
    expect(parsed.items[0].published_at).toBe(
      Date.parse('Mon, 01 Jan 2024 12:00:00 GMT')
    );
  });

  it('uses media:thumbnail when enclosure is absent', () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/">
  <channel>
    <title>Sample</title>
    <link>https://example.com/</link>
    <item>
      <title>With thumb</title>
      <link>https://example.com/post</link>
      <guid>https://example.com/post</guid>
      <media:thumbnail url="https://cdn.example.com/thumb.jpg" />
    </item>
  </channel>
</rss>`;
    const parsed = parseFeedXml(xml, 'https://example.com/feed.xml');
    expect(parsed.items[0].image_url).toBe('https://cdn.example.com/thumb.jpg');
  });

  it('reads plain RSS item.link when parser wraps link as array (Torrentfreak shape)', () => {
    const tf = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>TorrentFreak</title>
    <atom:link href="https://torrentfreak.com/feed/" rel="self" type="application/rss+xml"/>
    <link>https://torrentfreak.com/</link>
    <item>
      <title>Sample TF post</title>
      <link>https://torrentfreak.com/sample-post/</link>
      <guid isPermaLink="false">https://torrentfreak.com/?p=282712</guid>
      <pubDate>Tue, 15 Dec 2026 08:39:34 +0000</pubDate>
      <description><![CDATA[<p>Hello</p>]]></description>
    </item>
  </channel>
</rss>`;
    const parsed = parseFeedXml(tf, 'http://feeds.feedburner.com/Torrentfreak');
    expect(parsed.siteUrl).toBe('https://torrentfreak.com/');
    expect(parsed.items[0].url).toBe('https://torrentfreak.com/sample-post/');
    expect(parsed.items[0].guid).toBe('https://torrentfreak.com/?p=282712');
  });

  it('throws on unsupported xml', () => {
    expect(() => parseFeedXml('<html></html>', 'https://x')).toThrow(
      'unsupported_feed'
    );
  });
});

describe('discoverFeedUrlFromHtml', () => {
  it('finds rss link tag', () => {
    const html =
      '<html><head><link rel="alternate" type="application/rss+xml" href="/rss.xml"></head></html>';
    expect(discoverFeedUrlFromHtml(html, 'https://example.com/')).toBe(
      'https://example.com/rss.xml'
    );
  });
});
