import {
  articleMatchesQuery,
  isSearchQueryTooShort,
  parseSearchTerms,
  trimmedSearchQuery,
} from '@/utils/searchQuery';

describe('search length', () => {
  it('ignores surrounding whitespace', () => {
    expect(trimmedSearchQuery('  us  ')).toBe('us');
    expect(isSearchQueryTooShort('  a  ')).toBe(true);
    expect(isSearchQueryTooShort('  us  ')).toBe(false);
  });

  it('treats an empty query as not too short', () => {
    expect(isSearchQueryTooShort('   ')).toBe(false);
  });
});

describe('parseSearchTerms', () => {
  it('keeps spaced words as one phrase', () => {
    expect(parseSearchTerms('climate change')).toEqual(['climate change']);
  });

  it('splits plus-separated terms', () => {
    expect(parseSearchTerms('climate+change')).toEqual(['climate', 'change']);
  });

  it('splits mixed queries on plus first', () => {
    expect(parseSearchTerms('new york+times')).toEqual(['new york', 'times']);
  });

  it('ignores empty plus parts', () => {
    expect(parseSearchTerms('climate++change+')).toEqual(['climate', 'change']);
  });
});

describe('articleMatchesQuery', () => {
  const article = {
    title: 'Climate Change Summit',
    summary: 'Leaders meet',
    content: 'Times reporters covered the event',
  };

  it('requires the full phrase when words are spaced', () => {
    expect(articleMatchesQuery(article, 'climate change')).toBe(true);
    expect(articleMatchesQuery(article, 'climate summit')).toBe(false);
  });

  it('matches plus-separated terms independently', () => {
    expect(articleMatchesQuery(article, 'climate+times')).toBe(true);
    expect(articleMatchesQuery(article, 'climate+missing')).toBe(false);
  });
});
