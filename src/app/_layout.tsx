import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StyleSheet } from 'react-native';
import { AppLockGate } from '@/components/AppLockGate';
import { ClientSqliteProvider } from '@/components/ClientSqliteProvider';
import { MaintenanceHost } from '@/components/MaintenanceHost';
import { ScreenCaptureHost } from '@/components/ScreenCaptureHost';
import { WhatsNewHost } from '@/components/WhatsNewModal';
import { LocaleProvider } from '@/context/LocaleContext';
import { PrefsProvider } from '@/context/PrefsContext';
import { ThemeProvider, useTheme } from '@/context/ThemeContext';
import { defineMaintenanceTask } from '@/services/backgroundMaintenance';

defineMaintenanceTask();

function ThemedStack() {
  const { colors, resolved } = useTheme();
  return (
    <>
      <StatusBar style={resolved === 'dark' ? 'light' : 'light'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      />
    </>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <LocaleProvider>
        <PrefsProvider>
          <ThemeProvider>
            <ClientSqliteProvider>
              <MaintenanceHost>
                <ScreenCaptureHost />
                <AppLockGate>
                  <ThemedStack />
                  <WhatsNewHost />
                </AppLockGate>
              </MaintenanceHost>
            </ClientSqliteProvider>
          </ThemeProvider>
        </PrefsProvider>
      </LocaleProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
