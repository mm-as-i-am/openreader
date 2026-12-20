export type TopicFeedSource = 'google';

export type TopicFeedSuggestion = {
  source: TopicFeedSource;
  title: string;
  feedUrl: string;
};

/** Build Google News RSS suggestion for a topic keyword. */
export function buildTopicFeedSuggestions(topic: string): TopicFeedSuggestion[] {
  const q = topic.trim();
  if (!q) return [];

  const encoded = encodeURIComponent(q);

  return [
    {
      source: 'google',
      title: `${q} - Google News`,
      feedUrl: `https://news.google.com/rss/search?q=${encoded}&hl=en-US&gl=US&ceid=US:en`,
    },
  ];
}
