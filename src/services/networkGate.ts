import { Platform } from 'react-native';
import type { SyncMode } from '@/context/PrefsContext';

/** Returns true when sync is allowed for the given mode. */
export async function canSyncForMode(mode: SyncMode): Promise<boolean> {
  if (mode === 'off') return false;
  if (mode === 'on') return true;
  if (Platform.OS === 'web') return true;
  try {
    const Network = await import('expo-network');
    const state = await Network.getNetworkStateAsync();
    // Treat wifi / ethernet as "wifi" mode; skip cellular.
    return (
      state.isConnected === true &&
      (state.type === Network.NetworkStateType.WIFI ||
        state.type === Network.NetworkStateType.ETHERNET ||
        state.type === Network.NetworkStateType.VPN)
    );
  } catch {
    return true;
  }
}
