import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as WebBrowser from 'expo-web-browser';
import { Ionicons } from '@expo/vector-icons';
import { AppTextInput } from '@/components/AppTextInput';
import { MenuCheckbox } from '@/components/MenuCheckbox';
import { RemoteImagesDisabledAlert } from '@/components/RemoteImagesDisabledAlert';
import { SettingsOptionPicker } from '@/components/settings/SettingsOptionPicker';
import { useLocale } from '@/context/LocaleContext';
import { usePrefs } from '@/context/PrefsContext';
import { useTheme } from '@/context/ThemeContext';
import type { Feed, FeedViewFormat, OfflineFormat } from '@/db/types';
import {
  availableSpeechLanguages,
  isSpeechLanguageAvailable,
  normalizeSpeechLang,
  speechLanguageLabel,
  ttsDropdownLanguages,
} from '@/utils/speechLanguage';

type Props = {
  feed: Feed | null;
  onClose: () => void;
  onSave: (input: {
    title: string;
    exclude_from_sync: boolean;
    load_images: boolean;
    user_agent: string;
    offline_format: OfflineFormat;
    view_format: FeedViewFormat;
    tts_language: string | null;
  }) => void;
  onFindIcon?: () => Promise<'ok' | 'missing_site' | 'failed'>;
  onUnsubscribe?: () => void;
};

const OFFLINE_FORMATS: OfflineFormat[] = [
  'default',
  'full_page',
  'full_page_no_images',
];

const VIEW_FORMATS: FeedViewFormat[] = ['default', 'feed', 'web'];

function offlineFormatLabel(
  format: OfflineFormat,
  t: (key: string) => string
): string {
  if (format === 'full_page') return t('offlineFormatFullPage');
  if (format === 'full_page_no_images') return t('offlineFormatFullPageNoImages');
  return t('offlineFormatDefault');
}

function viewFormatLabel(
  format: FeedViewFormat,
  t: (key: string) => string
): string {
  if (format === 'web') return t('viewFormatWeb');
  if (format === 'feed') return t('viewFormatFeed');
  return t('viewFormatFeedDefault');
}

export function FeedEditModal({
  feed,
  onClose,
  onSave,
  onFindIcon,
  onUnsubscribe,
}: Props) {
  const { t, locale } = useLocale();
  const { colors } = useTheme();
  const { loadFaviconDuckDuckGo, loadRemoteImages } = usePrefs();
  const [remoteImagesAlertOpen, setRemoteImagesAlertOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [excludeFromSync, setExcludeFromSync] = useState(false);
  const [loadImages, setLoadImages] = useState(true);
  const [offlineFormat, setOfflineFormat] = useState<OfflineFormat>('default');
  const [viewFormat, setViewFormat] = useState<FeedViewFormat>('default');
  const [ttsLanguage, setTtsLanguage] = useState('');
  const [ttsAvailable, setTtsAvailable] = useState<string[]>([]);
  const [ttsVoicesReady, setTtsVoicesReady] = useState(false);
  const [formatPickerOpen, setFormatPickerOpen] = useState(false);
  const [viewFormatPickerOpen, setViewFormatPickerOpen] = useState(false);
  const [ttsPickerOpen, setTtsPickerOpen] = useState(false);
  const [findingIcon, setFindingIcon] = useState(false);
  const [findStatus, setFindStatus] = useState<string | null>(null);
  const [urlStatus, setUrlStatus] = useState<string | null>(null);
  const [iconSaved, setIconSaved] = useState(false);
  const [appliedFeed, setAppliedFeed] = useState<Feed | null>(null);

  if (feed !== appliedFeed) {
    setAppliedFeed(feed);
    if (feed) {
      setTitle(feed.title);
      setExcludeFromSync(feed.exclude_from_sync !== 0);
      setLoadImages(feed.load_images !== 0);
      setOfflineFormat(feed.offline_format ?? 'default');
      setViewFormat(feed.view_format ?? 'default');
      setTtsLanguage(normalizeSpeechLang(feed.tts_language) || '');
      setFormatPickerOpen(false);
      setViewFormatPickerOpen(false);
      setTtsPickerOpen(false);
      setTtsVoicesReady(false);
      setFindStatus(null);
      setFindingIcon(false);
      setUrlStatus(null);
      setIconSaved(Boolean(feed.icon_path));
    }
  }

  useEffect(() => {
    if (!feed) return;
    let cancelled = false;
    void (async () => {
      try {
        const Speech = await import('expo-speech');
        const voices = await Speech.getAvailableVoicesAsync();
        if (!cancelled) setTtsAvailable(availableSpeechLanguages(voices));
      } catch {
        if (!cancelled) setTtsAvailable([]);
      } finally {
        if (!cancelled) setTtsVoicesReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [feed]);

  if (!feed) return null;

  return (
    <>
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[styles.card, { backgroundColor: colors.surface }]}
          onPress={(e) => e.stopPropagation()}
        >
          <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1}>
            {feed.title}
          </Text>
          <View style={styles.urlBlock}>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={feed.feed_url}
              onPress={() => {
                void (async () => {
                  try {
                    await Clipboard.setStringAsync(feed.feed_url);
                    setUrlStatus(t('feedUrlCopied'));
                  } catch {
                    setUrlStatus(null);
                  }
                  void WebBrowser.openBrowserAsync(feed.feed_url);
                })();
              }}
            >
              <Text
                style={[styles.headerUrl, { color: colors.primary }]}
                numberOfLines={2}
              >
                {feed.feed_url}
              </Text>
            </Pressable>
            {urlStatus ? (
              <Text style={[styles.urlStatus, { color: colors.textMuted }]}>
                {urlStatus}
              </Text>
            ) : null}
          </View>

          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
            {t('editFeedName')}
          </Text>
          <AppTextInput
            value={title}
            onChangeText={setTitle}
            style={[
              styles.input,
              { color: colors.text, backgroundColor: colors.background, borderColor: colors.border },
            ]}
            autoFocus
          />

          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
            {t('offlineFormat')}
          </Text>
          <Pressable
            style={[
              styles.dropdown,
              {
                backgroundColor: colors.background,
                borderColor: colors.border,
              },
            ]}
            onPress={() => setFormatPickerOpen(true)}
          >
            <Text style={[styles.dropdownValue, { color: colors.text }]} numberOfLines={1}>
              {offlineFormatLabel(offlineFormat, t)}
            </Text>
            <Ionicons name="caret-down" size={14} color={colors.textSecondary} />
          </Pressable>

          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
            {t('viewFormat')}
          </Text>
          <Pressable
            style={[
              styles.dropdown,
              {
                backgroundColor: colors.background,
                borderColor: colors.border,
              },
            ]}
            onPress={() => setViewFormatPickerOpen(true)}
          >
            <Text style={[styles.dropdownValue, { color: colors.text }]} numberOfLines={1}>
              {viewFormatLabel(viewFormat, t)}
            </Text>
            <Ionicons name="caret-down" size={14} color={colors.textSecondary} />
          </Pressable>

          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
            {t('ttsLanguage')}
          </Text>
          <Pressable
            style={[
              styles.dropdown,
              {
                backgroundColor: colors.background,
                borderColor: colors.border,
              },
            ]}
            onPress={() => setTtsPickerOpen(true)}
          >
            <Text style={[styles.dropdownValue, { color: colors.text }]} numberOfLines={1}>
              {ttsLanguage
                ? speechLanguageLabel(ttsLanguage, locale)
                : t('ttsLanguageNotSet')}
            </Text>
            <Ionicons name="caret-down" size={14} color={colors.textSecondary} />
          </Pressable>
          {ttsVoicesReady &&
          ttsLanguage &&
          !isSpeechLanguageAvailable(ttsLanguage, ttsAvailable) ? (
            <Text style={[styles.findStatus, { color: colors.danger }]}>
              {ttsAvailable.length
                ? t('ttsLanguageUnavailable', {
                    languages: ttsAvailable
                      .map((code) => speechLanguageLabel(code, locale))
                      .join(', '),
                  })
                : t('ttsLanguageNoneAvailable')}
            </Text>
          ) : null}

          <Pressable
            style={styles.checkRow}
            onPress={() => setExcludeFromSync((v) => !v)}
          >
            <MenuCheckbox checked={excludeFromSync} />
            <Text style={[styles.checkLabel, { color: colors.text }]}>
              {t('excludeFromSync')}
            </Text>
          </Pressable>

          <Pressable
            style={styles.checkRow}
            onPress={() => {
              const next = !loadImages;
              setLoadImages(next);
              if (next && !loadRemoteImages) setRemoteImagesAlertOpen(true);
            }}
          >
            <MenuCheckbox checked={loadImages} />
            <Text style={[styles.checkLabel, { color: colors.text }]}>
              {t('showImages')}
            </Text>
          </Pressable>

          {onFindIcon && loadFaviconDuckDuckGo && !iconSaved ? (
            <View style={styles.findBlock}>
              <Pressable
                style={styles.findRow}
                disabled={findingIcon}
                onPress={() => {
                  void (async () => {
                    setFindingIcon(true);
                    setFindStatus(null);
                    try {
                      const result = await onFindIcon();
                      if (result === 'ok') {
                        setIconSaved(true);
                        setFindStatus(t('findFeedIconDone'));
                      } else if (result === 'missing_site') {
                        setFindStatus(t('findFeedIconMissingSite'));
                      } else setFindStatus(null);
                    } catch {
                      setFindStatus(null);
                    } finally {
                      setFindingIcon(false);
                    }
                  })();
                }}
              >
                {findingIcon ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <Text style={[styles.findLabel, { color: colors.primary }]}>
                    {t('findFeedIcon')}
                  </Text>
                )}
              </Pressable>
              {findStatus ? (
                <Text style={[styles.findStatus, { color: colors.textMuted }]}>
                  {findStatus}
                </Text>
              ) : null}
            </View>
          ) : null}

          <View style={styles.actions}>
            {onUnsubscribe ? (
              <Pressable onPress={onUnsubscribe} hitSlop={8} style={styles.unsubscribe}>
                <Text style={[styles.actionText, { color: colors.danger }]}>
                  {t('delete').toUpperCase()}
                </Text>
              </Pressable>
            ) : (
              <View style={styles.unsubscribe} />
            )}
            <Pressable onPress={onClose} hitSlop={8}>
              <Text style={[styles.actionText, { color: colors.textSecondary }]}>
                {t('cancel').toUpperCase()}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                if (!title.trim()) return;
                onSave({
                  title: title.trim(),
                  exclude_from_sync: excludeFromSync,
                  load_images: loadImages,
                  user_agent: 'standard',
                  offline_format: offlineFormat,
                  view_format: viewFormat,
                  tts_language: normalizeSpeechLang(ttsLanguage) || null,
                });
              }}
              hitSlop={8}
            >
              <Text
                style={[
                  styles.actionText,
                  {
                    color: colors.primary,
                    fontWeight: '700',
                  },
                ]}
              >
                {t('save').toUpperCase()}
              </Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>

      <SettingsOptionPicker<OfflineFormat>
        visible={formatPickerOpen}
        title={t('offlineFormat')}
        selected={offlineFormat}
        options={OFFLINE_FORMATS.map((value) => ({
          value,
          label: offlineFormatLabel(value, t),
        }))}
        onSelect={setOfflineFormat}
        onClose={() => setFormatPickerOpen(false)}
      />

      <SettingsOptionPicker<FeedViewFormat>
        visible={viewFormatPickerOpen}
        title={t('viewFormat')}
        selected={viewFormat}
        options={VIEW_FORMATS.map((value) => ({
          value,
          label: viewFormatLabel(value, t),
        }))}
        onSelect={setViewFormat}
        onClose={() => setViewFormatPickerOpen(false)}
      />

      <SettingsOptionPicker
        visible={ttsPickerOpen}
        title={t('ttsLanguage')}
        selected={ttsLanguage}
        options={[
          { value: '', label: t('ttsLanguageNotSet') },
          ...ttsDropdownLanguages(ttsLanguage, locale).map((value) => ({
            value,
            label: speechLanguageLabel(value, locale),
          })),
        ]}
        onSelect={setTtsLanguage}
        onClose={() => setTtsPickerOpen(false)}
      />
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
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    borderRadius: 4,
    padding: 20,
    maxWidth: 420,
    width: '100%',
    alignSelf: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  urlBlock: {
    marginTop: 4,
    marginBottom: 16,
  },
  headerUrl: {
    fontSize: 12,
    textDecorationLine: 'underline',
  },
  urlStatus: {
    fontSize: 12,
    marginTop: 4,
  },
  fieldLabel: {
    fontSize: 13,
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderRadius: 2,
    marginBottom: 14,
  },
  dropdown: {
    borderWidth: 1,
    borderRadius: 2,
    marginBottom: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dropdownValue: {
    flex: 1,
    fontSize: 15,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
  },
  checkLabel: {
    flex: 1,
    fontSize: 15,
  },
  findBlock: {
    marginTop: 4,
    marginBottom: 4,
  },
  findRow: {
    paddingVertical: 10,
    minHeight: 40,
    justifyContent: 'center',
  },
  findLabel: {
    fontSize: 15,
    fontWeight: '600',
  },
  findStatus: {
    fontSize: 12,
    marginTop: 2,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 24,
    marginTop: 20,
  },
  unsubscribe: {
    marginRight: 'auto',
  },
  actionText: {
    fontSize: 14,
    letterSpacing: 0.3,
  },
});
