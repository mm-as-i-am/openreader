export type OfflineFormat = 'default' | 'full_page' | 'full_page_no_images';
export type FeedViewFormat = 'default' | 'feed' | 'web';

export type Feed = {
  id: number;
  title: string;
  feed_url: string;
  site_url: string | null;
  description: string | null;
  icon_source_url: string | null;
  icon_path: string | null;
  unread_count: number;
  etag: string | null;
  last_modified: string | null;
  last_fetched_at: number | null;
  created_at: number;
  position: number;
  exclude_from_sync: number;
  load_images: number;
  user_agent: string;
  offline_format: OfflineFormat;
  view_format: FeedViewFormat;
  tts_language: string | null;
};

export type FeedSortMode =
  | 'dateNewest'
  | 'dateOldest'
  | 'az'
  | 'za'
  | 'custom';

export type ItemListRow = {
  id: number;
  feed_id: number;
  title: string;
  url: string | null;
  author: string | null;
  summary: string | null;
  image_url: string | null;
  image_path: string | null;
  published_at: number | null;
  is_read: number;
  is_starred: number;
  tag_names: string | null;
  feed_title: string;
  feed_load_images: number;
  feed_offline_format: OfflineFormat;
  feed_view_format: FeedViewFormat;
  feed_tts_language: string | null;
};

export type ItemDetail = ItemListRow & {
  guid: string;
  content: string | null;
  offline_html: string | null;
};

export type ItemCursor = {
  published_at: number | null;
  id: number;
};

export type SortOrder = 'newest' | 'oldest';
