import { buildTopicFeedSuggestions } from '@/services/topicFeeds';

describe('buildTopicFeedSuggestions', () => {
  it('returns a google news feed for a topic', () => {
    const rows = buildTopicFeedSuggestions('rockandroll');
    expect(rows).toHaveLength(1);
    expect(rows.map((r) => r.source)).toEqual(['google']);
    expect(rows[0].feedUrl).toContain('news.google.com/rss/search');
    expect(rows[0].feedUrl).toContain(encodeURIComponent('rockandroll'));
  });

  it('returns empty for blank topic', () => {
    expect(buildTopicFeedSuggestions('   ')).toEqual([]);
  });
});
