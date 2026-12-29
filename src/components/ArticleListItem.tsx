import { useState } from 'react';
import { Image } from 'expo-image';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ArticleTagLabels } from '@/components/ArticleTagLabels';
import { usePrefs } from '@/context/PrefsContext';
import { useTheme } from '@/context/ThemeContext';
import type { ItemListRow } from '@/db/types';
import { resolveImageUri } from '@/services/itemCache';
import { articleFontFamily } from '@/utils/articleFont';
import { formatRelativeDate } from '@/utils/dates';
import { decodeHtmlEntities } from '@/utils/text';

type Props = {
  item: ItemListRow;
  detailed: boolean;
  showFeedTitle?: boolean;
  highlighted?: boolean;
  onPress: () => void;
  onLongPress?: () => void;
};

export function ArticleListItem({
  item,
  detailed,
  showFeedTitle = true,
  highlighted = false,
  onPress,
  onLongPress,
}: Props) {
  const { colors, resolved } = useTheme();
  const { showImages, loadRemoteImages, listFontSizeStep, listLineHeightStep, listFont } =
    usePrefs();
  const read = item.is_read !== 0;
  const starred = item.is_starred !== 0;
  const showThumb =
    detailed && loadRemoteImages && showImages && item.feed_load_images !== 0
      ? resolveImageUri(item.image_url, item.image_path)
      : null;
  const thumbFailKey = `${item.id}:${showThumb ?? ''}`;
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const thumbFailed = failedKey === thumbFailKey;
  const thumbUri = showThumb && !thumbFailed ? showThumb : null;
  const summary = detailed && item.summary ? item.summary : null;
  const step = listFontSizeStep;
  const line = listLineHeightStep * 2;
  const fontFamily = articleFontFamily(listFont);
  const highlightBg =
    highlighted
      ? resolved === 'dark'
        ? '#333333'
        : '#dddddd'
      : colors.surface;
  const dateColor = read ? colors.textMuted : colors.primary;
  const dateLabel = formatRelativeDate(item.published_at);

  const title = (
    <View style={[styles.titleBlock, webBlock]}>
      <Text
        style={[
          styles.title,
          webInline,
          {
            color: read ? colors.textMuted : colors.text,
            fontWeight: read ? '400' : '700',
            fontSize: 16 + step,
            lineHeight: 16 + step + line,
            fontFamily,
          },
        ]}
        numberOfLines={detailed ? 3 : 2}
      >
        {starred ? (
          <Text>
            <Ionicons name="star" size={16} color={colors.accent} />
            {' '}
          </Text>
        ) : null}
        {decodeHtmlEntities(item.title)}
      </Text>
    </View>
  );

  const summaryText = summary ? (
    <Text
      style={[
        styles.summary,
        {
          color: read ? colors.textMuted : colors.textSecondary,
          fontSize: 14 + step,
          lineHeight: 20 + step + line,
          fontFamily,
        },
      ]}
      numberOfLines={3}
    >
      {summary}
    </Text>
  ) : null;

  const dateText = (
    <Text style={[styles.time, { color: dateColor, fontSize: 12 + step, fontFamily }]}>
      {dateLabel}
    </Text>
  );

  const thumb = thumbUri ? (
    <Image
      source={{ uri: thumbUri }}
      style={styles.thumb}
      contentFit="cover"
      cachePolicy={item.image_path ? 'none' : 'disk'}
      onError={() => setFailedKey(thumbFailKey)}
    />
  ) : null;

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      style={[
        styles.row,
        { backgroundColor: highlightBg, borderBottomColor: colors.border },
      ]}
    >
      {showFeedTitle ? (
        <View style={[styles.meta, thumb ? styles.metaThumb : null]}>
          <Text
            style={[
              styles.source,
              {
                color: read ? colors.textMuted : colors.textSecondary,
                fontSize: 12 + step,
                fontFamily,
              },
            ]}
            numberOfLines={1}
          >
            {item.feed_title}
          </Text>
          {dateText}
        </View>
      ) : null}
      {thumb ? (
        <View style={styles.splitRow}>
          <View style={styles.splitLeft}>
            {title}
            {summaryText}
          </View>
          <View style={styles.splitRight}>
            {!showFeedTitle ? dateText : null}
            {thumb}
          </View>
        </View>
      ) : (
        <>
          <View style={styles.titleRow}>
            {title}
            {!showFeedTitle ? dateText : null}
          </View>
          {summaryText ? <View style={styles.body}>{summaryText}</View> : null}
        </>
      )}
      <ArticleTagLabels
        names={item.tag_names}
        color={read ? colors.textMuted : colors.textSecondary}
        fontSize={11 + step}
        style={{ fontFamily }}
      />
    </Pressable>
  );
}

const webBlock = Platform.OS === 'web' ? ({ display: 'block' } as object) : null;
const webInline = Platform.OS === 'web' ? ({ display: 'inline' } as object) : null;

const styles = StyleSheet.create({
  row: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  metaThumb: {
    marginBottom: 8,
  },
  source: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  titleBlock: {
    flex: 1,
  },
  title: {},
  time: {
    flexShrink: 0,
  },
  splitRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  splitLeft: {
    flex: 1,
  },
  splitRight: {
    alignItems: 'flex-end',
    gap: 8,
  },
  body: {
    marginTop: 4,
  },
  summary: {
    marginTop: 4,
  },
  thumb: {
    width: 72,
    height: 72,
    borderRadius: 4,
  },
});
