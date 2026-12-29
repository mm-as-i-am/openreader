import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ArticleTagLabels } from '@/components/ArticleTagLabels';
import type { ItemListRow } from '@/db/types';
import { usePrefs } from '@/context/PrefsContext';
import { useTheme } from '@/context/ThemeContext';
import { articleFontFamily } from '@/utils/articleFont';
import { formatRelativeDate } from '@/utils/dates';
import { decodeHtmlEntities } from '@/utils/text';

type Props = {
  item: ItemListRow;
  showFeedTitle?: boolean;
  highlighted?: boolean;
  onPress: () => void;
  onLongPress?: () => void;
};

export function ArticleCardItem({
  item,
  showFeedTitle = true,
  highlighted = false,
  onPress,
  onLongPress,
}: Props) {
  const { colors, resolved } = useTheme();
  const { listFontSizeStep, listLineHeightStep, listFont } = usePrefs();
  const step = listFontSizeStep;
  const line = listLineHeightStep * 2;
  const fontFamily = articleFontFamily(listFont);
  const read = item.is_read !== 0;
  const starred = item.is_starred !== 0;
  const bg = highlighted
    ? resolved === 'dark'
      ? '#333333'
      : '#dddddd'
    : colors.card;
  const dateColor = read ? colors.textMuted : colors.primary;
  const dateLabel = formatRelativeDate(item.published_at);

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
      {showFeedTitle ? (
        <View style={styles.meta}>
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
          <Text style={[styles.time, { color: dateColor, fontSize: 12 + step, fontFamily }]}>
            {dateLabel}
          </Text>
        </View>
      ) : null}
      <View style={styles.titleRow}>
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
            numberOfLines={3}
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
        {!showFeedTitle ? (
          <Text style={[styles.time, { color: dateColor, fontSize: 12 + step, fontFamily }]}>
            {dateLabel}
          </Text>
        ) : null}
      </View>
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
  card: {
    marginHorizontal: 12,
    marginVertical: 6,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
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
});
