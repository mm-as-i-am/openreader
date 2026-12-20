import { Platform, StyleSheet } from 'react-native';

/**
 * Android often drops StyleSheet.hairlineWidth borders on every other list row
 * because the sub-pixel line is rounded away. A 1dp line always paints.
 */
export const listLineWidth =
  Platform.OS === 'android' ? 1 : StyleSheet.hairlineWidth;
