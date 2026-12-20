import { Platform } from 'react-native';
import type { SQLiteDatabase } from 'expo-sqlite';
import {
  loadPrefsFromStorage,
  type Prefs,
  type SyncMode,
} from '@/context/PrefsContext';
import { runScheduledAutoBackup } from '@/services/backup';
import { runArticleCleanup } from '@/services/cleanup';
import { canSyncForMode } from '@/services/networkGate';
import { notifyNewArticles } from '@/services/notify';
import { refreshAllStaleFeeds } from '@/services/refresh';

export type MaintenanceReason = 'start' | 'resume' | 'interval' | 'focus' | 'background';

export type MaintenanceResult = {
  synced: boolean;
  newItemCount: number;
  backedUpAt: number | null;
};

let running: Promise<MaintenanceResult> | null = null;
let didColdStartSync = false;

function syncModeForReason(prefs: Prefs, reason: MaintenanceReason): SyncMode {
  if (reason === 'start') return prefs.syncOnStart;
  if (reason === 'interval' || reason === 'background') return prefs.autoUpdate;
  // resume / focus: honor autoUpdate if on, else syncOnStart once-like behavior via resume
  if (prefs.autoUpdate !== 'off') return prefs.autoUpdate;
  if (reason === 'resume' && !didColdStartSync) return prefs.syncOnStart;
  return 'off';
}

export async function runMaintenanceCycle(
  db: SQLiteDatabase,
  reason: MaintenanceReason,
  prefsOverride?: Prefs
): Promise<MaintenanceResult> {
  if (running) return running;

  running = (async () => {
    const prefs = prefsOverride ?? (await loadPrefsFromStorage());
    let newItemCount = 0;
    let synced = false;

    const mode = syncModeForReason(prefs, reason);
    if (await canSyncForMode(mode)) {
      newItemCount = await refreshAllStaleFeeds(db, {
        articleLimit: prefs.articleLimitPerFeed,
        gateMs: prefs.syncIntervalHours * 60 * 60 * 1000,
      });
      synced = true;
      if (reason === 'start' || (reason === 'resume' && !didColdStartSync)) {
        didColdStartSync = true;
      }
      try {
        await notifyNewArticles(prefs, newItemCount);
      } catch {
        // notifications must not fail maintenance
      }
    }

    await runArticleCleanup(db, {
      cleanupReadAge: prefs.cleanupReadAge,
      cleanupUnreadAge: prefs.cleanupUnreadAge,
      keepStarredOnCleanup: prefs.keepStarredOnCleanup,
    });

    let backedUpAt: number | null = null;
    if (Platform.OS !== 'web') {
      backedUpAt = await runScheduledAutoBackup(db, {
        schedule: prefs.autoBackup,
        folderUri: prefs.autoBackupFolderUri,
        lastAt: prefs.lastAutoBackupAt,
      });
    }

    return { synced, newItemCount, backedUpAt };
  })();

  try {
    return await running;
  } finally {
    running = null;
  }
}

export function resetColdStartSyncFlag(): void {
  didColdStartSync = false;
}
