import { parseOpml, serializeOpml } from '@/services/opml';

const sample = `<?xml version="1.0" encoding="UTF-8"?>
<opml version="2.0">
  <head><title>Feeds</title></head>
  <body>
    <outline text="News">
      <outline type="rss" text="Heise" title="Heise" xmlUrl="https://www.heise.de/rss/heise-atom.xml" htmlUrl="https://www.heise.de"/>
      <outline type="rss" text="Dup" xmlUrl="https://www.heise.de/rss/heise-atom.xml"/>
    </outline>
    <outline type="rss" text="TF" xmlUrl="https://torrentfreak.com/feed/"/>
  </body>
</opml>`;

describe('parseOpml', () => {
  it('collects nested outlines and dedupes by xmlUrl', () => {
    const rows = parseOpml(sample);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      title: 'Heise',
      xmlUrl: 'https://www.heise.de/rss/heise-atom.xml',
      htmlUrl: 'https://www.heise.de',
    });
    expect(rows[1].xmlUrl).toBe('https://torrentfreak.com/feed/');
  });
});

describe('serializeOpml', () => {
  it('round-trips feed urls', () => {
    const xml = serializeOpml([
      {
        title: 'Heise',
        feed_url: 'https://www.heise.de/rss/heise-atom.xml',
        site_url: 'https://www.heise.de',
      },
    ]);
    const rows = parseOpml(xml);
    expect(rows).toEqual([
      {
        title: 'Heise',
        xmlUrl: 'https://www.heise.de/rss/heise-atom.xml',
        htmlUrl: 'https://www.heise.de',
      },
    ]);
  });
});
