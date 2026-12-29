import { useState } from 'react';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ArticleTagLabels } from '@/components/ArticleTagLabels';
import type { ItemListRow } from '@/db/types';
import { useTheme } from '@/context/ThemeContext';
import { usePrefs } from '@/context/PrefsContext';
import { resolveImageUri } from '@/services/itemCache';
import { articleFontFamily } from '@/utils/articleFont';
import { decodeHtmlEntities } from '@/utils/text';

type Props = {
  item: ItemListRow;
  highlighted?: boolean;
  onPress: () => void;
  onLongPress?: () => void;
};

export function ArticleGridItem({
  item,
  highlighted = false,
  onPress,
  onLongPress,
}: Props) {
  const { colors, resolved } = useTheme();
  const { showImages, loadRemoteImages, listFontSizeStep, listLineHeightStep, listFont } =
    usePrefs();
  const read = item.is_read !== 0;
  const uri =
    loadRemoteImages && showImages && item.feed_load_images !== 0
      ? resolveImageUri(item.image_url, item.image_path)
      : null;
  const imageFailKey = `${item.id}:${uri ?? ''}`;
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const imageFailed = failedKey === imageFailKey;
  const step = listFontSizeStep;
  const fontFamily = articleFontFamily(listFont);
  const tileBg = highlighted
    ? resolved === 'dark'
      ? '#333333'
      : '#dddddd'
    : colors.border;

  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} style={styles.cell}>
      <View style={[styles.tile, { backgroundColor: tileBg }]}>
        {uri && !imageFailed ? (
          <Image
            source={{ uri }}
            style={styles.image}
            contentFit="cover"
            cachePolicy={item.image_path ? 'none' : 'disk'}
            onError={() => setFailedKey(imageFailKey)}
          />
        ) : null}
        <View style={[styles.scrim, read && styles.scrimRead]} />
        <View style={styles.copy}>
          <Text
            style={[
              styles.title,
              {
                fontSize: 14 + step,
                lineHeight: 18 + step + listLineHeightStep * 2,
                fontFamily,
              },
            ]}
            numberOfLines={4}
          >
            {decodeHtmlEntities(item.title)}
          </Text>
          <ArticleTagLabels
            names={item.tag_names}
            color="rgba(255,255,255,0.85)"
            fontSize={10 + step}
            style={{ fontFamily }}
          />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cell: {
    flex: 1,
    padding: 4,
    maxWidth: '50%',
  },
  tile: {
    aspectRatio: 1,
    borderRadius: 4,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  image: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  scrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  scrimRead: {
    backgroundColor: 'rgba(0,0,0,0.62)',
  },
  copy: {
    padding: 10,
  },
  title: {
    color: '#fff',
    fontWeight: '700',
    textShadowColor: 'rgba(0,0,0,0.6)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  tags: {
    marginTop: 2,
    textShadowColor: 'rgba(0,0,0,0.6)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
});
