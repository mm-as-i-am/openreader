import {
  useCallback,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';
import { SQLiteProvider, type SQLiteDatabase } from 'expo-sqlite';
import { migrate } from '@/db/schema';
import { colors } from '@/theme/colors';

type Props = {
  children: ReactNode;
};

async function onInit(db: SQLiteDatabase) {
  await migrate(db);
}

function isAccessHandleError(error: Error): boolean {
  return /Access Handle|createSyncAccessHandle|NoModificationAllowedError/i.test(
    error.message
  );
}

/**
 * On web, OPFS sync access handles are exclusive to one document/worker.
 * SSR + hydrate (and Fast Refresh) can open a second handle and crash.
 * Mount the provider only after the client is ready, and remount on that error.
 */
function subscribeNoop() {
  return () => {};
}

function getClientReadySnapshot() {
  return true;
}

function getServerReadySnapshot() {
  return Platform.OS !== 'web';
}

export function ClientSqliteProvider({ children }: Props) {
  const clientReady = useSyncExternalStore(
    subscribeNoop,
    getClientReadySnapshot,
    getServerReadySnapshot
  );
  const [instanceKey, setInstanceKey] = useState(0);
  const [fatal, setFatal] = useState<string | null>(null);
  const retryScheduled = useRef(false);

  const onError = useCallback((error: Error) => {
    if (Platform.OS === 'web' && isAccessHandleError(error)) {
      if (retryScheduled.current) return;
      retryScheduled.current = true;
      setTimeout(() => {
        retryScheduled.current = false;
        setFatal(null);
        setInstanceKey((key) => key + 1);
      }, 500);
      return;
    }
    queueMicrotask(() => setFatal(error.message));
  }, []);

  if (!clientReady) {
    return (
      <View style={styles.boot}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (fatal) {
    return (
      <View style={styles.boot}>
        <Text style={styles.error}>{fatal}</Text>
      </View>
    );
  }

  return (
    <SQLiteProvider
      key={instanceKey}
      databaseName="feedr.db"
      onInit={onInit}
      onError={onError}
    >
      {children}
    </SQLiteProvider>
  );
}

const styles = StyleSheet.create({
  boot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    padding: 24,
  },
  error: {
    color: colors.danger,
    textAlign: 'center',
  },
});
