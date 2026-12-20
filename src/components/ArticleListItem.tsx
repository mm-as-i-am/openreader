import { useState } from 'react';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ArticleTagLabels } from '@/components/ArticleTagLabels';
import { usePrefs } from '@/context/PrefsContext';
import { useTheme } from '@/context/ThemeContext';
import type { ItemListRow } from '@/db/types';
import { resolveImageUri } from '@/services/itemCache';
import { formatRelativeDate } from '@/utils/dates';
import { decodeHtmlEntities } from '@/utils/text';

type Props = {
  item: ItemListRow;
  detailed: boolean;
  highlighted?: boolean;
  onPress: () => void;
  onLongPress?: () => void;
};

export function ArticleListItem({
  item,
  detailed,
  highlighted = false,
  onPress,
  onLongPress,
}: Props) {
  const { colors, resolved } = useTheme();
  const { showImages, loadRemoteImages, listFontSizeStep } = usePrefs();
  const read = item.is_read !== 0;
  const showThumb =
    detailed && loadRemoteImages && showImages && item.feed_load_images !== 0
      ? resolveImageUri(item.image_url, item.image_path)
      : null;
  const thumbFailKey = `${item.id}:${showThumb ?? ''}`;
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const thumbFailed = failedKey === thumbFailKey;
  const step = listFontSizeStep;
  const highlightBg =
    highlighted
      ? resolved === 'dark'
        ? '#333333'
        : '#dddddd'
      : colors.surface;

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      style={[
        styles.row,
        { backgroundColor: highlightBg, borderBottomColor: colors.border },
      ]}
    >
      <View style={styles.meta}>
        <Ionicons
          name={item.is_starred ? 'star' : 'star-outline'}
          size={16}
          color={item.is_starred ? colors.accent : colors.textMuted}
        />
        {!read ? (
          <View style={[styles.dot, { backgroundColor: colors.unreadDot }]} />
        ) : (
          <View style={styles.dotSpacer} />
        )}
        <Text
          style={[
            styles.source,
            {
              color: read ? colors.textMuted : colors.textSecondary,
              fontSize: 12 + step,
            },
          ]}
          numberOfLines={1}
        >
          {item.feed_title}
        </Text>
        <Text
          style={[
            styles.time,
            { color: read ? colors.textMuted : colors.primary, fontSize: 12 + step },
          ]}
        >
          {formatRelativeDate(item.published_at)}
        </Text>
      </View>
      <View style={styles.body}>
        <View style={styles.textCol}>
          <Text
            style={[
              styles.title,
              {
                color: read ? colors.textMuted : colors.text,
                fontWeight: read ? '400' : '700',
                fontSize: 16 + step,
                lineHeight: 22 + step,
              },
            ]}
            numberOfLines={detailed ? 3 : 2}
          >
            {decodeHtmlEntities(item.title)}
          </Text>
          {detailed && item.summary ? (
            <Text
              style={[
                styles.summary,
                {
                  color: read ? colors.textMuted : colors.textSecondary,
                  fontSize: 14 + step,
                  lineHeight: 20 + step,
                },
              ]}
              numberOfLines={3}
            >
              {item.summary}
            </Text>
          ) : null}
          <ArticleTagLabels
            names={item.tag_names}
            color={read ? colors.textMuted : colors.textSecondary}
            fontSize={11 + step}
          />
        </View>
        {showThumb && !thumbFailed ? (
          <Image
            source={{ uri: showThumb }}
            style={styles.thumb}
            contentFit="cover"
            cachePolicy={item.image_path ? 'none' : 'disk'}
            onError={() => setFailedKey(thumbFailKey)}
          />
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  dotSpacer: {
    width: 8,
    height: 8,
  },
  source: {
    flex: 1,
  },
  time: {},
  body: {
    flexDirection: 'row',
    gap: 12,
  },
  textCol: {
    flex: 1,
  },
  title: {},
  summary: {
    marginTop: 4,
  },
  thumb: {
    width: 72,
    height: 72,
    borderRadius: 4,
  },
});
