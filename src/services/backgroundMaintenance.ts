import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SQLite from 'expo-sqlite';
import { loadPrefsFromStorage, PREFS_STORAGE_KEY } from '@/context/PrefsContext';
import { migrate } from '@/db/schema';
import { runMaintenanceCycle } from '@/services/maintenance';

export const MAINTENANCE_TASK = 'feedr-maintenance';

let defined = false;

export function defineMaintenanceTask(): void {
  if (defined || Platform.OS === 'web') return;
  defined = true;

  // Lazy require so web/Metro does not pull native task modules eagerly.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const TaskManager = require('expo-task-manager') as typeof import('expo-task-manager');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const BackgroundTask = require('expo-background-task') as typeof import('expo-background-task');

  TaskManager.defineTask(MAINTENANCE_TASK, async () => {
    try {
      const db = await SQLite.openDatabaseAsync('feedr.db');
      await migrate(db);
      const result = await runMaintenanceCycle(db, 'background');
      if (result.backedUpAt != null) {
        const prefs = await loadPrefsFromStorage();
        await AsyncStorage.setItem(
          PREFS_STORAGE_KEY,
          JSON.stringify({ ...prefs, lastAutoBackupAt: result.backedUpAt })
        );
      }
      return BackgroundTask.BackgroundTaskResult.Success;
    } catch {
      return BackgroundTask.BackgroundTaskResult.Failed;
    }
  });
}

export async function syncBackgroundTaskRegistration(): Promise<void> {
  if (Platform.OS === 'web') return;
  defineMaintenanceTask();

  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const TaskManager = require('expo-task-manager') as typeof import('expo-task-manager');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const BackgroundTask = require('expo-background-task') as typeof import('expo-background-task');

  const prefs = await loadPrefsFromStorage();
  const wantBackground =
    prefs.autoUpdate !== 'off' ||
    prefs.autoBackup !== 'off' ||
    prefs.cleanupReadAge !== 'never' ||
    prefs.cleanupUnreadAge !== 'never';

  const registered = await TaskManager.isTaskRegisteredAsync(MAINTENANCE_TASK);
  if (wantBackground && !registered) {
    const minutes = Math.max(15, prefs.syncIntervalHours * 60);
    await BackgroundTask.registerTaskAsync(MAINTENANCE_TASK, {
      minimumInterval: minutes,
    });
  } else if (!wantBackground && registered) {
    await BackgroundTask.unregisterTaskAsync(MAINTENANCE_TASK);
  }
}
