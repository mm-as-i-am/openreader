import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { usePrefs } from '@/context/PrefsContext';
import { colors } from '@/theme/colors';
import { isDuckDuckGoFaviconUrl } from '@/utils/urls';

type Props = {
  path?: string | null;
  sourceUrl?: string | null;
  size?: number;
};

export function FeedIcon({ path, sourceUrl, size = 28 }: Props) {
  const { loadFaviconDuckDuckGo } = usePrefs();
  const blockedDuckDuckGo =
    !loadFaviconDuckDuckGo &&
    (isDuckDuckGoFaviconUrl(path) || isDuckDuckGoFaviconUrl(sourceUrl));

  if (path && !blockedDuckDuckGo) {
    return (
      <Image
        source={{ uri: path }}
        style={{ width: size, height: size, borderRadius: 4 }}
        contentFit="cover"
      />
    );
  }

  return (
    <View style={[styles.fallback, { width: size, height: size, borderRadius: size / 5 }]}>
      <Ionicons name="logo-rss" size={size * 0.7} color={colors.accent} />
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
