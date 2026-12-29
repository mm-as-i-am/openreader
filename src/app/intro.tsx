import { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { router, type Href } from 'expo-router';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { AppSwitch } from '@/components/AppSwitch';
import { useLocale } from '@/context/LocaleContext';
import { usePrefs, type SyncMode } from '@/context/PrefsContext';
import { useTheme } from '@/context/ThemeContext';
import {
  configureNotificationChannel,
  ensureNotificationPermissions,
} from '@/services/notify';

const LOGO_BIG = 180;
const LOGO_SMALL = 72;
const LAST_STEP = 7;

function syncModeFromSwitch(current: SyncMode, enabled: boolean): SyncMode {
  if (!enabled) return 'off';
  return current === 'off' ? 'on' : current;
}

export default function IntroScreen() {
  const { t } = useLocale();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const smallPortrait = height >= width && width < 600;
  const prefs = usePrefs();
  const [step, setStep] = useState(0);
  const [notificationsDraft, setNotificationsDraft] = useState<boolean | null>(null);
  const [disableRemoteImagesDraft, setDisableRemoteImagesDraft] = useState<
    boolean | null
  >(null);
  const [disableFaviconsDraft, setDisableFaviconsDraft] = useState<boolean | null>(
    null
  );
  const [autoUpdateDraft, setAutoUpdateDraft] = useState<boolean | null>(null);
  const [syncOnStartDraft, setSyncOnStartDraft] = useState<boolean | null>(null);
  const progress = useSharedValue(0);

  const notificationsOn = notificationsDraft ?? prefs.showNotifications;
  const disableRemoteImages =
    disableRemoteImagesDraft ?? !prefs.loadRemoteImages;
  const disableFavicons = disableFaviconsDraft ?? !prefs.loadFaviconDuckDuckGo;
  const autoUpdateOn = autoUpdateDraft ?? prefs.autoUpdate !== 'off';
  const syncOnStartOn = syncOnStartDraft ?? prefs.syncOnStart !== 'off';

  const centerTop = useMemo(
    () => Math.max(insets.top + 48, height * 0.28),
    [height, insets.top]
  );
  const topTop = insets.top + 28;

  const logoStyle = useAnimatedStyle(() => {
    const size = LOGO_BIG + (LOGO_SMALL - LOGO_BIG) * progress.value;
    const top = centerTop + (topTop - centerTop) * progress.value;
    return {
      width: size,
      height: size,
      top,
    };
  });

  const nameStyle = useAnimatedStyle(() => {
    const size = LOGO_BIG + (LOGO_SMALL - LOGO_BIG) * progress.value;
    const top = centerTop + (topTop - centerTop) * progress.value + size + 16;
    return {
      top,
      fontSize: 32 - 10 * progress.value,
    };
  });

  const goNext = () => {
    if (step === 0) {
      progress.value = withTiming(1, {
        duration: 480,
        easing: Easing.out(Easing.cubic),
      });
      setStep(1);
      return;
    }
    if (step < LAST_STEP) setStep(step + 1);
  };

  const onToggleNotifications = (next: boolean) => {
    if (!next) {
      setNotificationsDraft(false);
      return;
    }
    void (async () => {
      const granted = await ensureNotificationPermissions(true);
      setNotificationsDraft(granted);
      if (granted) {
        await configureNotificationChannel({
          ...prefs,
          showNotifications: true,
        });
      }
    })();
  };

  const finish = () => {
    prefs.replacePrefs({
      unreadOnly: prefs.unreadOnly,
      detailedList: prefs.detailedList,
      sortOrder: prefs.sortOrder,
      groupByFeed: prefs.groupByFeed,
      markReadOnScroll: prefs.markReadOnScroll,
      viewMode: prefs.viewMode,
      showImages: prefs.showImages,
      loadRemoteImages: !disableRemoteImages,
      loadFaviconDuckDuckGo: !disableFavicons,
      fontSizeStep: prefs.fontSizeStep,
      lineHeightStep: prefs.lineHeightStep,
      listFontSizeStep: prefs.listFontSizeStep,
      listLineHeightStep: prefs.listLineHeightStep,
      listFont: prefs.listFont,
      articleFont: prefs.articleFont,
      theme: prefs.theme,
      feedSortMode: prefs.feedSortMode,
      autoUpdate: syncModeFromSwitch(prefs.autoUpdate, autoUpdateOn),
      syncIntervalHours: prefs.syncIntervalHours,
      articleLimitPerFeed: prefs.articleLimitPerFeed,
      syncOnStart: syncModeFromSwitch(prefs.syncOnStart, syncOnStartOn),
      showNotifications: notificationsOn,
      playNotificationSound: prefs.playNotificationSound,
      notificationSound: prefs.notificationSound,
      vibrateOnNew: prefs.vibrateOnNew,
      ledOnNew: prefs.ledOnNew,
      cleanupReadAge: prefs.cleanupReadAge,
      cleanupUnreadAge: prefs.cleanupUnreadAge,
      keepStarredOnCleanup: prefs.keepStarredOnCleanup,
      landscapeDualView: prefs.landscapeDualView,
      dualPaneLeftPercent: prefs.dualPaneLeftPercent,
      showAllArticles: prefs.showAllArticles,
      showStarredArticles: prefs.showStarredArticles,
      showTags: prefs.showTags,
      headerShowUnreadOnly: prefs.headerShowUnreadOnly,
      headerShowRefresh: prefs.headerShowRefresh,
      headerShowSearch: prefs.headerShowSearch,
      headerShowOpenInBrowser: prefs.headerShowOpenInBrowser,
      markReadFabSide: prefs.markReadFabSide,
      markReadConfirm: prefs.markReadConfirm,
      articleViewFormat: prefs.articleViewFormat,
      doubleTapAction: prefs.doubleTapAction,
      voiceReading: prefs.voiceReading,
      autoBackup: prefs.autoBackup,
      autoBackupFolderUri: prefs.autoBackupFolderUri,
      lastAutoBackupAt: prefs.lastAutoBackupAt,
      biometricLock: prefs.biometricLock,
      disableScreenshots: prefs.disableScreenshots,
      introCompleted: true,
    });
    router.replace('/' as Href);
  };

  const aboutTop = topTop + LOGO_SMALL + 56;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Animated.View style={[styles.logoWrap, logoStyle]}>
        <Image
          source={require('../../assets/icon.png')}
          style={styles.logo}
          contentFit="contain"
        />
      </Animated.View>
      <Animated.Text style={[styles.appName, { color: colors.text }, nameStyle]}>
        {t('appName')}
      </Animated.Text>

      {step === 1 ? (
        <View style={[styles.about, { top: aboutTop }]}>
          <Text style={[styles.aboutText, { color: colors.text }]}>{t('introAbout')}</Text>
        </View>
      ) : null}

      {step === 2 ? (
        <View style={[styles.about, { top: aboutTop }]}>
          <Text style={[styles.checkText, { color: colors.text }]}>{t('introCheck')}</Text>
        </View>
      ) : null}

      {step === 3 ? (
        <ScrollView
          style={[styles.features, { top: aboutTop }]}
          contentContainerStyle={styles.featuresContent}
        >
          <Text style={[styles.aboutText, { color: colors.text }]}>{t('introSync')}</Text>
          <View style={[styles.row, { borderBottomColor: colors.border }]}>
            <View style={styles.rowText}>
              <Text style={[styles.rowTitle, { color: colors.text }]}>
                {t('autoUpdate')}
              </Text>
            </View>
            <AppSwitch
              value={autoUpdateOn}
              onValueChange={setAutoUpdateDraft}
              variant="surface"
              size="settings"
            />
          </View>
          <View style={[styles.row, { borderBottomColor: colors.border }]}>
            <View style={styles.rowText}>
              <Text style={[styles.rowTitle, { color: colors.text }]}>
                {t('syncOnStart')}
              </Text>
            </View>
            <AppSwitch
              value={syncOnStartOn}
              onValueChange={setSyncOnStartDraft}
              variant="surface"
              size="settings"
            />
          </View>
        </ScrollView>
      ) : null}

      {step === 4 ? (
        <ScrollView
          style={[styles.features, { top: aboutTop }]}
          contentContainerStyle={styles.featuresContent}
        >
          <Text style={[styles.notifyInfo, { color: colors.text }]}>
            {t('introNotifyInfo')}
          </Text>
          <View style={[styles.row, { borderBottomColor: colors.border }]}>
            <View style={styles.rowText}>
              <Text style={[styles.rowTitle, { color: colors.text }]}>
                {t('showNotifications')}
              </Text>
            </View>
            <AppSwitch
              value={notificationsOn}
              onValueChange={onToggleNotifications}
              variant="surface"
              size="settings"
            />
          </View>
        </ScrollView>
      ) : null}

      {step === 5 ? (
        <ScrollView
          style={[styles.features, { top: aboutTop }]}
          contentContainerStyle={styles.featuresContent}
        >
          <Text style={[styles.aboutText, { color: colors.text }]}>
            {t('introFaviconInfo')}
          </Text>
          <View style={[styles.row, { borderBottomColor: colors.border }]}>
            <View style={styles.rowText}>
              <Text style={[styles.rowTitle, { color: colors.text }]}>
                {t('introDisableFavicons')}
              </Text>
            </View>
            <AppSwitch
              value={disableFavicons}
              onValueChange={setDisableFaviconsDraft}
              variant="surface"
              size="settings"
            />
          </View>
        </ScrollView>
      ) : null}

      {step === 6 ? (
        <ScrollView
          style={[styles.features, { top: aboutTop }]}
          contentContainerStyle={styles.featuresContent}
        >
          <Text style={[styles.aboutText, { color: colors.text }]}>
            {t('introImagesInfo')}
          </Text>
          <View style={[styles.row, { borderBottomColor: colors.border }]}>
            <View style={styles.rowText}>
              <Text style={[styles.rowTitle, { color: colors.text }]}>
                {t('introDisableRemoteImages')}
              </Text>
            </View>
            <AppSwitch
              value={disableRemoteImages}
              onValueChange={setDisableRemoteImagesDraft}
              variant="surface"
              size="settings"
            />
          </View>
        </ScrollView>
      ) : null}

      {step === 7 ? (
        <View style={[styles.about, { top: aboutTop }]}>
          <Text style={[styles.aboutText, { color: colors.text }]}>{t('introDone')}</Text>
        </View>
      ) : null}

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <Pressable
          onPress={step < LAST_STEP ? goNext : finish}
          style={[
            styles.button,
            smallPortrait ? styles.buttonFull : styles.buttonFixed,
            { backgroundColor: colors.primary },
          ]}
        >
          <Text style={styles.buttonText}>
            {step < LAST_STEP ? t('introNext') : t('introStart')}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  logoWrap: {
    position: 'absolute',
    alignSelf: 'center',
    borderRadius: 28,
    overflow: 'hidden',
  },
  logo: {
    width: '100%',
    height: '100%',
  },
  appName: {
    position: 'absolute',
    alignSelf: 'center',
    width: '100%',
    textAlign: 'center',
    fontWeight: '700',
  },
  about: {
    position: 'absolute',
    left: 28,
    right: 28,
  },
  aboutText: {
    fontSize: 18,
    lineHeight: 24,
    marginBottom: 20,
    textAlign: 'center',
  },
  checkText: {
    fontSize: 18,
    lineHeight: 24,
    marginBottom: 20,
    textAlign: 'center',
  },
  notifyInfo: {
    marginTop: 20,
    marginBottom: 20,
    fontSize: 18,
    lineHeight: 24,
    textAlign: 'center',
  },
  features: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 88,
  },
  featuresContent: {
    paddingHorizontal: 22,
    paddingBottom: 24,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 60,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 14,
  },
  rowText: {
    flex: 1,
  },
  rowTitle: {
    fontSize: 16,
  },
  footer: {
    position: 'absolute',
    left: 22,
    right: 22,
    bottom: 0,
    alignItems: 'center',
  },
  button: {
    minHeight: 48,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonFull: {
    alignSelf: 'stretch',
    width: '100%',
  },
  buttonFixed: {
    width: 300,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
