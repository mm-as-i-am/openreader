import { Platform } from 'react-native';
import type {
  NotificationSoundId,
  Prefs,
} from '@/context/PrefsContext';
import { t } from '@/i18n';

const CHANNEL_ID = 'feedr-new-articles';
const NOTICE_ID = 'feedr-new-articles-notice';

async function getNotifications() {
  if (Platform.OS === 'web') return null;
  try {
    return await import('expo-notifications');
  } catch {
    return null;
  }
}

export async function ensureNotificationPermissions(
  showNotifications: boolean
): Promise<boolean> {
  if (!showNotifications || Platform.OS === 'web') return false;
  const Notifications = await getNotifications();
  if (!Notifications) return false;
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

function soundForPref(
  playSound: boolean,
  soundId: NotificationSoundId
): boolean | string {
  if (!playSound || soundId === 'silent') return false;
  return 'default';
}

export async function configureNotificationChannel(prefs: Prefs): Promise<void> {
  if (Platform.OS !== 'android') return;
  const Notifications = await getNotifications();
  if (!Notifications) return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'New articles',
    importance: Notifications.AndroidImportance.DEFAULT,
    sound: soundForPref(prefs.playNotificationSound, prefs.notificationSound)
      ? 'default'
      : null,
    enableVibrate: prefs.vibrateOnNew,
    enableLights: prefs.ledOnNew,
    lightColor: '#1976D2',
    vibrationPattern: prefs.vibrateOnNew ? [0, 250, 120, 250] : undefined,
  });
}

async function dismissExistingNewArticleNotice(
  Notifications: NonNullable<Awaited<ReturnType<typeof getNotifications>>>
): Promise<void> {
  try {
    await Notifications.dismissNotificationAsync(NOTICE_ID);
  } catch {
    /* none presented with that id */
  }
  try {
    const presented = await Notifications.getPresentedNotificationsAsync();
    for (const entry of presented) {
      const id = entry.request.identifier;
      if (id === NOTICE_ID) {
        await Notifications.dismissNotificationAsync(id);
      }
    }
  } catch {
    /* ignore */
  }
}

export async function notifyNewArticles(
  prefs: Prefs,
  newItemCount: number
): Promise<void> {
  if (!prefs.showNotifications || newItemCount <= 0 || Platform.OS === 'web') {
    return;
  }
  const ok = await ensureNotificationPermissions(true);
  if (!ok) return;

  await configureNotificationChannel(prefs);
  const Notifications = await getNotifications();
  if (!Notifications) return;

  await dismissExistingNewArticleNotice(Notifications);

  const title = t('notificationNewTitle');
  const body = t('notificationNewBody', { count: newItemCount });

  await Notifications.scheduleNotificationAsync({
    identifier: NOTICE_ID,
    content: {
      title,
      body,
      sound: soundForPref(prefs.playNotificationSound, prefs.notificationSound),
      vibrate: prefs.vibrateOnNew ? [0, 250, 120, 250] : undefined,
      ...(Platform.OS === 'android' ? { channelId: CHANNEL_ID } : null),
    },
    trigger: null,
  });
}

const AUTOMATION_NOTICE_ID = 'feedr-automation-notice';

async function dismissExistingAutomationNotice(
  Notifications: NonNullable<Awaited<ReturnType<typeof getNotifications>>>
): Promise<void> {
  try {
    await Notifications.dismissNotificationAsync(AUTOMATION_NOTICE_ID);
  } catch {
    /* none presented with that id */
  }
  try {
    const presented = await Notifications.getPresentedNotificationsAsync();
    for (const entry of presented) {
      const id = entry.request.identifier;
      if (id === AUTOMATION_NOTICE_ID) {
        await Notifications.dismissNotificationAsync(id);
      }
    }
  } catch {
    /* ignore */
  }
}

export async function notifyAutomationMatches(
  prefs: Prefs,
  taggedCount: number
): Promise<void> {
  if (!prefs.showNotifications || taggedCount <= 0 || Platform.OS === 'web') {
    return;
  }
  const ok = await ensureNotificationPermissions(true);
  if (!ok) return;

  await configureNotificationChannel(prefs);
  const Notifications = await getNotifications();
  if (!Notifications) return;

  await dismissExistingAutomationNotice(Notifications);

  const title = t('notificationAutomationTitle');
  const body = t('notificationAutomationBody', { count: taggedCount });

  await Notifications.scheduleNotificationAsync({
    identifier: AUTOMATION_NOTICE_ID,
    content: {
      title,
      body,
      sound: soundForPref(prefs.playNotificationSound, prefs.notificationSound),
      vibrate: prefs.vibrateOnNew ? [0, 250, 120, 250] : undefined,
      ...(Platform.OS === 'android' ? { channelId: CHANNEL_ID } : null),
    },
    trigger: null,
  });
}
