import { type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { FeedIcon } from '@/components/FeedIcon';
import { usePrefs } from '@/context/PrefsContext';
import { useTheme } from '@/context/ThemeContext';
import type { Feed } from '@/db/types';
import { listLineWidth } from '@/theme/hairline';
import { formatRelativeDate } from '@/utils/dates';

type Props = {
  feed: Feed;
  selected?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  showBadge?: boolean;
  showMeta?: boolean;
  leading?: ReactNode;
  trailing?: ReactNode;
};

export function FeedListRow({
  feed,
  selected = false,
  onPress,
  onLongPress,
  showBadge = true,
  showMeta = true,
  leading,
  trailing,
}: Props) {
  const { colors, resolved } = useTheme();
  const { listFontSizeStep } = usePrefs();
  const step = listFontSizeStep;
  const muted = feed.unread_count === 0;
  const bg = selected
    ? resolved === 'dark'
      ? '#333333'
      : '#dddddd'
    : colors.surface;
  const rowStyle = [
    styles.row,
    leading ? styles.rowWithLeading : null,
    { backgroundColor: bg, borderBottomColor: colors.border },
  ];

  const body = (
    <>
      {leading}
      <FeedIcon path={feed.icon_path} sourceUrl={feed.icon_source_url} size={28} />
      <View style={styles.text}>
        <Text
          style={[
            styles.title,
            {
              color: muted ? colors.textMuted : colors.text,
              fontSize: 16 + step,
            },
          ]}
          numberOfLines={1}
        >
          {feed.title}
        </Text>
        {showMeta ? (
          <Text
            style={[
              styles.meta,
              {
                color: muted ? colors.textMuted : colors.textSecondary,
                fontSize: 12 + step,
              },
            ]}
          >
            {formatRelativeDate(feed.last_fetched_at)}
          </Text>
        ) : null}
      </View>
      {showBadge && feed.unread_count > 0 ? (
        <View style={[styles.badge, { backgroundColor: colors.badge }]}>
          <Text style={styles.badgeText}>{feed.unread_count}</Text>
        </View>
      ) : null}
      {trailing}
    </>
  );

  if (onPress || onLongPress) {
    return (
      <Pressable style={rowStyle} onPress={onPress} onLongPress={onLongPress}>
        {body}
      </Pressable>
    );
  }

  return <View style={rowStyle}>{body}</View>;
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
    minHeight: 56,
    borderBottomWidth: listLineWidth,
  },
  rowWithLeading: {
    paddingLeft: 0,
  },
  text: { flex: 1 },
  title: {
    fontWeight: '400',
  },
  meta: {
    marginTop: 2,
  },
  badge: {
    minWidth: 28,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    alignItems: 'center',
  },
  badgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
});
