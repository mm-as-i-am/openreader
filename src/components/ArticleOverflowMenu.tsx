import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MenuCheckbox } from '@/components/MenuCheckbox';
import { RemoteImagesDisabledAlert } from '@/components/RemoteImagesDisabledAlert';
import { useLocale } from '@/context/LocaleContext';
import { usePrefs } from '@/context/PrefsContext';
import { useTheme } from '@/context/ThemeContext';

type Props = {
  visible: boolean;
  onClose: () => void;
  onOpenFonts: () => void;
  starred: boolean;
  onToggleStar: () => void;
  onAddTag: () => void;
};

export function ArticleOverflowMenu({
  visible,
  onClose,
  onOpenFonts,
  starred,
  onToggleStar,
  onAddTag,
}: Props) {
  const { t } = useLocale();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { showImages, setShowImages, loadRemoteImages } = usePrefs();
  const [remoteImagesAlertOpen, setRemoteImagesAlertOpen] = useState(false);

  return (
    <>
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        style={[styles.backdrop, { paddingTop: insets.top + 52 }]}
        onPress={onClose}
      >
        <View style={[styles.menu, { backgroundColor: colors.surface }]}>
          <Pressable
            style={styles.row}
            onPress={() => {
              const enabling = !showImages;
              setShowImages(!showImages);
              onClose();
              if (enabling && !loadRemoteImages) setRemoteImagesAlertOpen(true);
            }}
          >
            <Text style={[styles.label, { color: colors.text }]}>{t('showImages')}</Text>
            <MenuCheckbox checked={showImages} />
          </Pressable>
          <Pressable
            style={styles.row}
            onPress={() => {
              onClose();
              onOpenFonts();
            }}
          >
            <Text style={[styles.label, { color: colors.text }]}>{t('fonts')}</Text>
          </Pressable>
          <Pressable
            style={styles.row}
            onPress={() => {
              onToggleStar();
              onClose();
            }}
          >
            <Text style={[styles.label, { color: colors.text }]}>{t('star')}</Text>
            <MenuCheckbox checked={starred} />
          </Pressable>
          <Pressable
            style={styles.row}
            onPress={() => {
              onClose();
              onAddTag();
            }}
          >
            <Text style={[styles.label, { color: colors.text }]}>{t('addTag')}</Text>
          </Pressable>
        </View>
      </Pressable>
    </Modal>
    <RemoteImagesDisabledAlert
      visible={remoteImagesAlertOpen}
      onClose={() => setRemoteImagesAlertOpen(false)}
    />
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.25)',
    alignItems: 'flex-end',
    paddingRight: 8,
  },
  menu: {
    minWidth: 220,
    borderRadius: 4,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    paddingVertical: 4,
  },
  row: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  label: {
    flex: 1,
    fontSize: 15,
  },
});
