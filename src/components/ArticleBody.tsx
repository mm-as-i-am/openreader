import { useEffect, useRef, useState } from 'react';
import {
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  type StyleProp,
  type ViewStyle,
  type ScrollViewInstance,
} from 'react-native';
import { Image } from 'expo-image';
import { usePrefs } from '@/context/PrefsContext';
import { useTheme } from '@/context/ThemeContext';
import type { ItemDetail } from '@/db/types';
import { resolveImageUri } from '@/services/itemCache';
import { articleFontFamily } from '@/utils/articleFont';
import { formatRelativeDate } from '@/utils/dates';
import { decodeHtmlEntities, stripHtml } from '@/utils/text';

export type ArticlePaneData = {
  item: ItemDetail;
  bodyHtml: string | null;
};

type Props = {
  data: ArticlePaneData;
  scrollable?: boolean;
  preview?: boolean;
  onTap?: () => void;
  onDoubleTap?: () => void;
  onScrollActivity?: (scrolling: boolean) => void;
  bottomInset?: number;
  /** Pager sibling layout — width without a wrapper View that blocks key moves. */
  style?: StyleProp<ViewStyle>;
};

const BASE_BODY = 17;
const BASE_LINE = 28;
const BASE_TITLE = 24;
const BASE_TITLE_LINE = 32;

export function ArticleBody({
  data,
  scrollable = true,
  preview = false,
  onTap,
  onDoubleTap,
  onScrollActivity,
  bottomInset = 40,
  style,
}: Props) {
  const { colors } = useTheme();
  const { fontSizeStep, lineHeightStep, articleFont, showImages, loadRemoteImages } =
    usePrefs();
  const { item, bodyHtml } = data;
  const allowImages = loadRemoteImages && showImages && item.feed_load_images !== 0;
  const bodyText = stripHtml(bodyHtml || item.content || item.summary || '');
  const heroUri = resolveImageUri(item.image_url, item.image_path);
  const heroFailKey = `${item.id}:${heroUri ?? ''}`;
  const [heroFailedKey, setHeroFailedKey] = useState<string | null>(null);
  const heroFailed = heroFailedKey === heroFailKey;
  const [heroWidth, setHeroWidth] = useState(0);
  const [heroMeta, setHeroMeta] = useState<{ uri: string; aspect: number } | null>(
    null
  );
  const heroAspect = heroMeta?.uri === heroUri ? heroMeta.aspect : null;
  const bodySize = BASE_BODY + fontSizeStep;
  const bodyLine = BASE_LINE + fontSizeStep + lineHeightStep * 2;
  const titleSize = BASE_TITLE + fontSizeStep;
  const titleLine = BASE_TITLE_LINE + fontSizeStep;
  const fontFamily = articleFontFamily(articleFont);
  const lastTap = useRef(0);
  const singleTapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const prevItemIdRef = useRef<number | null>(null);

  // Reset scroll only when this pane receives a different article.
  useEffect(() => {
    if (prevItemIdRef.current === item.id) return;
    prevItemIdRef.current = item.id;
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [item.id]);

  useEffect(() => {
    return () => {
      if (singleTapTimer.current) clearTimeout(singleTapTimer.current);
    };
  }, []);

  const handlePress = () => {
    const now = Date.now();
    if (onDoubleTap && now - lastTap.current < 300) {
      if (singleTapTimer.current) {
        clearTimeout(singleTapTimer.current);
        singleTapTimer.current = null;
      }
      onDoubleTap();
      lastTap.current = 0;
      return;
    }
    lastTap.current = now;
    if (singleTapTimer.current) clearTimeout(singleTapTimer.current);
    singleTapTimer.current = setTimeout(() => {
      singleTapTimer.current = null;
      onTap?.();
    }, onDoubleTap ? 300 : 0);
  };

  const notifyScroll = (scrolling: boolean) => {
    onScrollActivity?.(scrolling);
  };

  const onScroll = (_e: NativeSyntheticEvent<NativeScrollEvent>) => {
    notifyScroll(true);
  };

  const inner = (
    <>
      <Text style={[styles.source, { color: colors.primary }]}>{item.feed_title}</Text>
      <Text
        style={[
          styles.title,
          {
            color: colors.text,
            fontSize: titleSize,
            lineHeight: titleLine,
            fontFamily,
          },
        ]}
        numberOfLines={preview ? 4 : undefined}
      >
        {decodeHtmlEntities(item.title)}
      </Text>
      <Text style={[styles.date, { color: colors.textSecondary }]}>
        {formatRelativeDate(item.published_at)}
      </Text>
      {allowImages && heroUri && !heroFailed ? (
        <Image
          source={{ uri: heroUri }}
          style={[
            styles.hero,
            heroWidth > 0 && heroAspect
              ? { height: heroWidth * heroAspect }
              : null,
          ]}
          contentFit="contain"
          cachePolicy={item.image_path ? 'none' : 'disk'}
          onLayout={(event) => setHeroWidth(event.nativeEvent.layout.width)}
          onLoad={(event) => {
            const { width, height } = event.source;
            if (heroUri && width > 0 && height > 0) {
              setHeroMeta({ uri: heroUri, aspect: height / width });
            }
          }}
          onError={() => setHeroFailedKey(heroFailKey)}
        />
      ) : null}
      <Text
        style={[
          styles.body,
          {
            color: colors.text,
            fontSize: bodySize,
            lineHeight: bodyLine,
            fontFamily,
          },
        ]}
        numberOfLines={preview ? 12 : undefined}
      >
        {bodyText}
      </Text>
    </>
  );

  const tapsEnabled = scrollable && Boolean(onTap || onDoubleTap);

  return (
    <ScrollView
      ref={scrollRef}
      style={[styles.pane, { backgroundColor: colors.surface }, style]}
      contentContainerStyle={styles.scrollContent}
      scrollEnabled={scrollable}
      showsVerticalScrollIndicator={false}
      scrollEventThrottle={16}
      onScroll={scrollable ? onScroll : undefined}
      onScrollBeginDrag={scrollable ? () => notifyScroll(true) : undefined}
      onScrollEndDrag={scrollable ? () => notifyScroll(false) : undefined}
      onMomentumScrollEnd={scrollable ? () => notifyScroll(false) : undefined}
    >
      {/* Always Pressable so a pane moving into the center slot does not remount the hero image. */}
      <Pressable
        style={[styles.content, { paddingBottom: bottomInset }]}
        onPress={tapsEnabled ? handlePress : undefined}
        disabled={!tapsEnabled}
      >
        {inner}
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  pane: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  content: {
    paddingHorizontal: 18,
    paddingTop: 18,
  },
  source: {
    fontSize: 13,
    marginBottom: 8,
  },
  title: {
    fontWeight: '700',
  },
  date: {
    marginTop: 8,
    fontSize: 13,
  },
  hero: {
    marginTop: 16,
    width: '100%',
    height: 200,
    borderRadius: 4,
  },
  body: {
    marginTop: 18,
  },
});
