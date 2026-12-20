import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ArticleTagLabels } from '@/components/ArticleTagLabels';
import type { ItemListRow } from '@/db/types';
import { usePrefs } from '@/context/PrefsContext';
import { useTheme } from '@/context/ThemeContext';
import { formatRelativeDate } from '@/utils/dates';
import { decodeHtmlEntities } from '@/utils/text';

type Props = {
  item: ItemListRow;
  highlighted?: boolean;
  onPress: () => void;
  onLongPress?: () => void;
};

export function ArticleCardItem({
  item,
  highlighted = false,
  onPress,
  onLongPress,
}: Props) {
  const { colors, resolved } = useTheme();
  const { listFontSizeStep } = usePrefs();
  const step = listFontSizeStep;
  const read = item.is_read !== 0;
  const bg = highlighted
    ? resolved === 'dark'
      ? '#333333'
      : '#dddddd'
    : colors.card;

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      style={[
        styles.card,
        {
          backgroundColor: bg,
          borderColor: colors.border,
        },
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
        numberOfLines={3}
      >
        {decodeHtmlEntities(item.title)}
      </Text>
      <ArticleTagLabels
        names={item.tag_names}
        color={read ? colors.textMuted : colors.textSecondary}
        fontSize={11 + step}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 12,
    marginVertical: 6,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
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
  title: {},
});
