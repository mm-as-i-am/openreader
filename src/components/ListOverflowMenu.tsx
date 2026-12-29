import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { AppSwitch } from '@/components/AppSwitch';
import { MenuCheckbox } from '@/components/MenuCheckbox';
import { RemoteImagesDisabledAlert } from '@/components/RemoteImagesDisabledAlert';
import { useLocale } from '@/context/LocaleContext';
import { usePrefs } from '@/context/PrefsContext';
import { useTheme } from '@/context/ThemeContext';

type Props = {
  visible: boolean;
  onClose: () => void;
  onEditFeed?: () => void;
  showAutoSync?: boolean;
  showTags?: boolean;
  showImagesToggle?: boolean;
  /** When set with onToggleFeedShowImages, the checkbox is this feed's load_images flag. */
  feedShowImages?: boolean;
  onToggleFeedShowImages?: () => void;
  onOpenInBrowser?: () => void;
  onHeaderItems?: () => void;
  onOpenFonts?: () => void;
};

export function ListOverflowMenu({
  visible,
  onClose,
  onEditFeed,
  showAutoSync,
  showTags,
  showImagesToggle,
  feedShowImages,
  onToggleFeedShowImages,
  onOpenInBrowser,
  onHeaderItems,
  onOpenFonts,
}: Props) {
  const { t } = useLocale();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { autoUpdate, setAutoUpdate, showImages, setShowImages, loadRemoteImages } =
    usePrefs();
  const feedToggle =
    feedShowImages != null && onToggleFeedShowImages != null;
  const imagesChecked = feedToggle ? feedShowImages : showImages;
  const [remoteImagesAlertOpen, setRemoteImagesAlertOpen] = useState(false);

  return (
    <>
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        style={[styles.backdrop, { paddingTop: insets.top + 48 }]}
        onPress={onClose}
      >
        <View style={[styles.menu, { backgroundColor: colors.surface }]}>
          <Pressable
            style={styles.row}
            onPress={() => {
              onClose();
              router.push('/settings');
            }}
          >
            <Text style={[styles.label, { color: colors.text }]}>{t('settings')}</Text>
          </Pressable>
          <Pressable
            style={styles.row}
            onPress={() => {
              onClose();
              router.push('/automations');
            }}
          >
            <Text style={[styles.label, { color: colors.text }]}>{t('automations')}</Text>
          </Pressable>
          {onHeaderItems ? (
            <>
              <Pressable
                style={styles.row}
                onPress={() => {
                  onClose();
                  onHeaderItems();
                }}
              >
                <Text style={[styles.label, { color: colors.text }]}>{t('headerItems')}</Text>
              </Pressable>
              <View style={[styles.separator, { backgroundColor: colors.border }]} />
            </>
          ) : null}
          {onEditFeed ? (
            <Pressable
              style={styles.row}
              onPress={() => {
                onClose();
                onEditFeed();
              }}
            >
              <Text style={[styles.label, { color: colors.text }]}>{t('editFeed')}</Text>
            </Pressable>
          ) : null}
          {showTags ? (
            <Pressable
              style={styles.row}
              onPress={() => {
                onClose();
                router.push('/tags');
              }}
            >
              <Text style={[styles.label, { color: colors.text }]}>{t('tags')}</Text>
            </Pressable>
          ) : null}
          {showImagesToggle ? (
            <Pressable
              style={styles.row}
              onPress={() => {
                const enabling = !imagesChecked;
                if (feedToggle) onToggleFeedShowImages();
                else setShowImages(!showImages);
                onClose();
                if (enabling && !loadRemoteImages) setRemoteImagesAlertOpen(true);
              }}
            >
              <Text style={[styles.label, { color: colors.text }]}>{t('showImages')}</Text>
              <MenuCheckbox checked={imagesChecked} />
            </Pressable>
          ) : null}
          {onOpenFonts ? (
            <Pressable
              style={styles.row}
              onPress={() => {
                onClose();
                onOpenFonts();
              }}
            >
              <Text style={[styles.label, { color: colors.text }]}>{t('fonts')}</Text>
            </Pressable>
          ) : null}
          {showAutoSync ? (
            <View style={styles.row}>
              <Text style={[styles.label, { color: colors.text }]} numberOfLines={2}>
                {t('autoUpdate')}
              </Text>
              <AppSwitch
                value={autoUpdate !== 'off'}
                onValueChange={(on) => {
                  setAutoUpdate(on ? 'on' : 'off');
                  onClose();
                }}
                variant="surface"
              />
            </View>
          ) : null}
          {onOpenInBrowser ? (
            <Pressable
              style={styles.row}
              onPress={() => {
                onClose();
                onOpenInBrowser();
              }}
            >
              <Text style={[styles.label, { color: colors.text }]}>{t('openInBrowser')}</Text>
            </Pressable>
          ) : null}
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
    backgroundColor: 'rgba(0,0,0,0.2)',
    alignItems: 'flex-end',
    paddingRight: 8,
  },
  menu: {
    minWidth: 280,
    maxWidth: 320,
    borderRadius: 4,
    elevation: 8,
    shadowColor: '#000',
    shadowOpacity: 0.28,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    paddingVertical: 6,
  },
  row: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  label: {
    flex: 1,
    flexShrink: 1,
    fontSize: 15,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 6,
    marginHorizontal: 10,
  },
});
