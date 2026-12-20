import { Platform } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import type { LocalAuthenticationError } from 'expo-local-authentication';

export type BiometricAuthResult = {
  success: boolean;
  error?: LocalAuthenticationError;
};

export function isNativeSecurityAvailable(): boolean {
  return Platform.OS === 'ios' || Platform.OS === 'android';
}

export async function biometricsEnrolled(): Promise<boolean> {
  if (!isNativeSecurityAvailable()) return false;
  return LocalAuthentication.isEnrolledAsync();
}

export async function biometricsSupported(): Promise<boolean> {
  if (!isNativeSecurityAvailable()) return false;
  try {
    const [hardware, types] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.supportedAuthenticationTypesAsync(),
    ]);
    return hardware && types.length > 0;
  } catch {
    return false;
  }
}

export async function authenticateBiometric(options: {
  promptMessage: string;
  cancelLabel: string;
}): Promise<BiometricAuthResult> {
  if (!isNativeSecurityAvailable()) return { success: false };
  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: options.promptMessage,
      cancelLabel: options.cancelLabel,
      disableDeviceFallback: false,
    });
    if (result.success) return { success: true };
    return { success: false, error: result.error };
  } catch {
    return { success: false, error: 'not_available' };
  }
}

export async function cancelBiometricAuth(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await LocalAuthentication.cancelAuthenticate();
  } catch {
    // The prompt may already be gone.
  }
}
