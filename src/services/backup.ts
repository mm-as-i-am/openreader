import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SQLiteDatabase } from 'expo-sqlite';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { PREFS_STORAGE_KEY, type Prefs } from '@/context/PrefsContext';
import { exportOpml, importOpml } from '@/services/opml';

export const BACKUP_SCHEMA_VERSION = 1;
const PREFS_KEY = PREFS_STORAGE_KEY;

export type FeedrBackup = {
  version: number;
  exportedAt: number;
  prefs: Partial<Prefs>;
  opml: string;
};

type SafModule = typeof import('expo-file-system/legacy').StorageAccessFramework;

function getSaf(): SafModule | null {
  if (Platform.OS === 'web') return null;
  try {
    // Native-only; avoid static import so web Metro does not resolve SAF.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const legacy = require('expo-file-system/legacy') as typeof import('expo-file-system/legacy');
    return legacy.StorageAccessFramework;
  } catch {
    return null;
  }
}

export function backupFileName(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `feedr-backup-${y}${m}${d}.json`;
}

export async function buildBackup(db: SQLiteDatabase): Promise<FeedrBackup> {
  const raw = await AsyncStorage.getItem(PREFS_KEY);
  let prefs: Partial<Prefs> = {};
  if (raw) {
    try {
      prefs = JSON.parse(raw) as Partial<Prefs>;
    } catch {
      prefs = {};
    }
  }
  const opml = await exportOpml(db);
  return {
    version: BACKUP_SCHEMA_VERSION,
    exportedAt: Date.now(),
    prefs,
    opml,
  };
}

export function serializeBackup(backup: FeedrBackup): string {
  return JSON.stringify(backup, null, 2);
}

export function parseBackup(json: string): FeedrBackup {
  const data = JSON.parse(json) as FeedrBackup;
  if (!data || typeof data !== 'object' || typeof data.opml !== 'string') {
    throw new Error('invalid_backup');
  }
  return data;
}

/** Share or download a backup (manual "Backup now"). */
export async function shareBackupNow(db: SQLiteDatabase): Promise<void> {
  const backup = await buildBackup(db);
  const body = serializeBackup(backup);
  const name = backupFileName();

  if (Platform.OS === 'web') {
    const blob = new Blob([body], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
    return;
  }

  const out = new File(Paths.cache, name);
  if (out.exists) out.delete();
  out.create();
  await out.write(body);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(out.uri, {
      mimeType: 'application/json',
      dialogTitle: name,
    });
  }
}

/** Write a text file into an SAF directory URI (Android). */
export async function writeStringToFolder(
  folderUri: string,
  fileNameWithoutExt: string,
  mimeType: string,
  body: string
): Promise<string> {
  const Saf = getSaf();
  if (!Saf) throw new Error('saf_unavailable');
  const fileUri = await Saf.createFileAsync(
    folderUri,
    fileNameWithoutExt,
    mimeType
  );
  await Saf.writeAsStringAsync(fileUri, body);
  return fileUri;
}

/** Write backup into an SAF directory URI (Android). */
export async function writeBackupToFolder(
  db: SQLiteDatabase,
  folderUri: string
): Promise<string> {
  const backup = await buildBackup(db);
  const body = serializeBackup(backup);
  const name = backupFileName();
  return writeStringToFolder(
    folderUri,
    name.replace(/\.json$/i, ''),
    'application/json',
    body
  );
}

/** Write OPML into an SAF directory URI (Android). */
export async function writeOpmlToFolder(
  db: SQLiteDatabase,
  folderUri: string
): Promise<string> {
  const xml = await exportOpml(db);
  return writeStringToFolder(
    folderUri,
    'feedr-subscriptions',
    'text/xml',
    xml
  );
}

export async function pickBackupFolder(): Promise<string | null> {
  if (Platform.OS === 'web') return null;
  const Saf = getSaf();
  if (!Saf) return null;
  try {
    const result = await Saf.requestDirectoryPermissionsAsync();
    if (!result.granted || !result.directoryUri) return null;
    return result.directoryUri;
  } catch {
    return null;
  }
}

export function isAutoBackupDue(
  schedule: 'off' | 'daily' | 'weekly',
  lastAt: number | null
): boolean {
  if (schedule === 'off') return false;
  if (lastAt == null) return true;
  const elapsed = Date.now() - lastAt;
  if (schedule === 'daily') return elapsed >= 24 * 60 * 60 * 1000;
  if (schedule === 'weekly') return elapsed >= 7 * 24 * 60 * 60 * 1000;
  return false;
}

export async function runScheduledAutoBackup(
  db: SQLiteDatabase,
  options: {
    schedule: 'off' | 'daily' | 'weekly';
    folderUri: string | null;
    lastAt: number | null;
  }
): Promise<number | null> {
  if (!isAutoBackupDue(options.schedule, options.lastAt)) return null;
  if (!options.folderUri) return null;
  if (Platform.OS === 'web') return null;
  await writeBackupToFolder(db, options.folderUri);
  return Date.now();
}

export async function restoreBackup(
  db: SQLiteDatabase,
  json: string
): Promise<{ imported: number; failed: number; prefs: Partial<Prefs> }> {
  const backup = parseBackup(json);
  const { imported, failed } = await importOpml(db, backup.opml);
  return { imported, failed, prefs: backup.prefs ?? {} };
}
