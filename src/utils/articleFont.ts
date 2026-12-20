import { Platform } from 'react-native';
import type { ArticleFont } from '@/context/PrefsContext';

export const ARTICLE_FONTS: ArticleFont[] = ['system', 'sans', 'serif', 'mono'];

export function normalizeArticleFont(value: unknown): ArticleFont {
  return value === 'sans' || value === 'serif' || value === 'mono' || value === 'system'
    ? value
    : 'system';
}

export function articleFontFamily(font: ArticleFont): string | undefined {
  if (font === 'system') return undefined;
  if (font === 'sans') {
    return Platform.select({ android: 'sans-serif', web: 'sans-serif', default: undefined });
  }
  if (font === 'serif') {
    return Platform.select({ ios: 'Georgia', android: 'serif', default: 'serif' });
  }
  return Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' });
}

export function articleFontLabel(
  font: ArticleFont,
  t: (key: string) => string
): string {
  if (font === 'sans') return t('fontSans');
  if (font === 'serif') return t('fontSerif');
  if (font === 'mono') return t('fontMono');
  return t('fontSystem');
}
