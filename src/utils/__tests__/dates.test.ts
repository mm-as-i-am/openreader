import { parseFeedDate } from '@/utils/dates';

describe('parseFeedDate', () => {
  it('returns null for empty', () => {
    expect(parseFeedDate(null)).toBeNull();
    expect(parseFeedDate('')).toBeNull();
  });

  it('treats small numbers as seconds', () => {
    expect(parseFeedDate(1_700_000_000)).toBe(1_700_000_000_000);
  });

  it('keeps millisecond timestamps', () => {
    expect(parseFeedDate(1_700_000_000_000)).toBe(1_700_000_000_000);
  });

  it('parses ISO strings', () => {
    const ms = parseFeedDate('2024-01-15T12:00:00Z');
    expect(ms).toBe(Date.parse('2024-01-15T12:00:00Z'));
  });

  it('returns null for invalid strings', () => {
    expect(parseFeedDate('not-a-date')).toBeNull();
  });
});
