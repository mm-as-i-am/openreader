export const MIN_SEARCH_CHARS = 2;

export function trimmedSearchQuery(query: string): string {
  return query.trim();
}

export function isSearchQueryTooShort(query: string): boolean {
  const trimmed = trimmedSearchQuery(query);
  return trimmed.length > 0 && trimmed.length < MIN_SEARCH_CHARS;
}

export function parseSearchTerms(query: string): string[] {
  return query
    .split('+')
    .map((term) => term.trim())
    .filter(Boolean);
}

export function likePattern(term: string): string {
  return `%${term.replace(/%/g, '\\%').replace(/_/g, '\\_')}%`;
}

export const SEARCH_TERM_SQL = `(items.title LIKE ? ESCAPE '\\' OR IFNULL(items.summary,'') LIKE ? ESCAPE '\\' OR IFNULL(items.content,'') LIKE ? ESCAPE '\\')`;

export function articleMatchesQuery(
  article: { title: string; summary?: string | null; content?: string | null },
  query: string
): boolean {
  const terms = parseSearchTerms(query);
  if (terms.length === 0) return false;
  const haystack = `${article.title}\n${article.summary ?? ''}\n${article.content ?? ''}`.toLowerCase();
  return terms.every((term) => haystack.includes(term.toLowerCase()));
}
