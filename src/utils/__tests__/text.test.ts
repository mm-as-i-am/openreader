import {
  allImageUrls,
  decodeHtmlEntities,
  firstImageUrl,
  rewriteHtmlImageSrcs,
  stripHtml,
  truncate,
} from '@/utils/text';

describe('decodeHtmlEntities', () => {
  it('decodes decimal numeric entities', () => {
    expect(decodeHtmlEntities('TorrentFreak&#8217;s')).toBe("TorrentFreak\u2019s");
  });

  it('decodes hex numeric entities', () => {
    expect(decodeHtmlEntities('say&#x2019;s')).toBe('say\u2019s');
  });

  it('decodes named curly quotes', () => {
    expect(decodeHtmlEntities('&lsquo;hi&rsquo; &ldquo;there&rdquo;')).toBe(
      '\u2018hi\u2019 \u201Cthere\u201D'
    );
  });
});

describe('stripHtml', () => {
  it('returns empty for nullish', () => {
    expect(stripHtml(null)).toBe('');
    expect(stripHtml(undefined)).toBe('');
  });

  it('strips tags and collapses whitespace', () => {
    expect(stripHtml('<p>Hello <b>world</b></p>')).toBe('Hello world');
  });

  it('removes script and style blocks', () => {
    expect(
      stripHtml('<style>.x{}</style><p>A</p><script>alert(1)</script>')
    ).toBe('A');
  });

  it('decodes common entities', () => {
    expect(stripHtml('A&amp;B&nbsp;C&lt;D&gt;')).toBe('A&B C<D>');
  });

  it('decodes numeric apostrophe in titles', () => {
    expect(stripHtml('Court&#8217;s order')).toBe('Court\u2019s order');
  });

  it('uses image alt when the html has no other text', () => {
    expect(
      stripHtml(
        '<img src="https://imgs.xkcd.com/comics/monthly.png" title="Fallback title" alt="I don&#39;t see why they say to do a test restore." />'
      )
    ).toBe("I don't see why they say to do a test restore.");
  });

  it('uses image title when alt is missing and there is no other text', () => {
    expect(
      stripHtml('<img src="https://imgs.xkcd.com/comics/monthly.png" title="Hello, internet friends." />')
    ).toBe('Hello, internet friends.');
  });

  it('keeps article text instead of image alt', () => {
    expect(stripHtml('<p>Hello</p><img src="https://example.com/a.png" alt="Ignored">')).toBe(
      'Hello'
    );
  });

  it('keeps apostrophes inside a double-quoted image alt', () => {
    expect(
      stripHtml(
        '<img src="https://imgs.xkcd.com/comics/monthly.png" alt="I don\'t see why they say to do a test restore." />'
      )
    ).toBe("I don't see why they say to do a test restore.");
  });
});

describe('firstImageUrl / allImageUrls', () => {
  it('finds first img src', () => {
    expect(firstImageUrl('<p><img src="https://a/x.png"></p>')).toBe(
      'https://a/x.png'
    );
  });

  it('collects unique image urls', () => {
    const html =
      '<img src="https://a/1.png"><img src="https://a/2.png"><img src="https://a/1.png">';
    expect(allImageUrls(html)).toEqual([
      'https://a/1.png',
      'https://a/2.png',
    ]);
  });
});

describe('rewriteHtmlImageSrcs', () => {
  it('rewrites mapped sources', () => {
    const map = new Map([['https://a/1.png', 'file:///local/1.png']]);
    expect(
      rewriteHtmlImageSrcs('<img alt="x" src="https://a/1.png">', map)
    ).toBe('<img alt="x" src="file:///local/1.png">');
  });
});

describe('truncate', () => {
  it('leaves short text alone', () => {
    expect(truncate('hi', 10)).toBe('hi');
  });

  it('truncates with ellipsis', () => {
    expect(truncate('abcdefghij', 5)).toBe('abcd…');
  });
});
