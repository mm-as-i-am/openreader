import { StyleSheet, TextInput, type TextInputProps } from 'react-native';

export function AppTextInput({ style, ...props }: TextInputProps) {
  return <TextInput {...props} style={[styles.base, style]} />;
}

const styles = StyleSheet.create({
  base: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
});
