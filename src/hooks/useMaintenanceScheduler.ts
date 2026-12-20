import { useEffect, useRef } from 'react';
import { AppState, Platform, type AppStateStatus } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { usePrefs } from '@/context/PrefsContext';
import { syncBackgroundTaskRegistration } from '@/services/backgroundMaintenance';
import { runMaintenanceCycle } from '@/services/maintenance';

/**
 * Foreground maintenance: cold-start / resume sync, autoUpdate interval,
 * and background-task registration when prefs change.
 */
export function useMaintenanceScheduler(enabled: boolean): void {
  const db = useSQLiteContext();
  const {
    autoUpdate,
    syncOnStart,
    syncIntervalHours,
    autoBackup,
    cleanupReadAge,
    cleanupUnreadAge,
    setLastAutoBackupAt,
    ready,
  } = usePrefs();
  const appState = useRef(AppState.currentState);
  const started = useRef(false);

  useEffect(() => {
    if (!enabled || !ready || Platform.OS === 'web') {
      void syncBackgroundTaskRegistration().catch(() => undefined);
    } else {
      void syncBackgroundTaskRegistration().catch(() => undefined);
    }
  }, [
    enabled,
    ready,
    autoUpdate,
    autoBackup,
    cleanupReadAge,
    cleanupUnreadAge,
    syncIntervalHours,
  ]);

  useEffect(() => {
    if (!enabled || !ready) return;

    const run = async (reason: 'start' | 'resume' | 'interval') => {
      try {
        const result = await runMaintenanceCycle(db, reason);
        if (result.backedUpAt != null) setLastAutoBackupAt(result.backedUpAt);
      } catch {
        // ignore
      }
    };

    if (!started.current) {
      started.current = true;
      void run('start');
    }

    const onChange = (next: AppStateStatus) => {
      const prev = appState.current ?? 'active';
      appState.current = next;
      if (
        (prev === 'inactive' || prev === 'background') &&
        next === 'active'
      ) {
        void run('resume');
      }
    };
    const sub = AppState.addEventListener('change', onChange);

    let interval: ReturnType<typeof setInterval> | null = null;
    if (autoUpdate !== 'off') {
      const ms = syncIntervalHours * 60 * 60 * 1000;
      interval = setInterval(() => {
        if (AppState.currentState === 'active') void run('interval');
      }, ms);
    }

    return () => {
      sub.remove();
      if (interval) clearInterval(interval);
    };
  }, [
    enabled,
    ready,
    db,
    autoUpdate,
    syncOnStart,
    syncIntervalHours,
    setLastAutoBackupAt,
  ]);
}
