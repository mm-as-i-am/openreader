import { View, StyleSheet } from 'react-native';
import { Stack } from 'expo-router';
import { AppBar } from '@/components/AppBar';
import { AppChromeProvider, useAppChrome } from '@/context/AppChromeContext';
import { useTheme } from '@/context/ThemeContext';

function ReaderChrome() {
  const { chrome } = useAppChrome();
  const { colors } = useTheme();

  const showBar = chrome.visible !== false;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {showBar ? (
        <AppBar
          title={chrome.title}
          subtitle={chrome.subtitle}
          leftIcon={chrome.leftIcon ?? 'arrow-back'}
          onLeftPress={chrome.onLeftPress}
          onTitlePress={chrome.onTitlePress}
          titleCaret={chrome.titleCaret}
          titleStyle={chrome.titleStyle}
          right={chrome.right}
        />
      ) : null}
      <View style={styles.body}>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.background },
            animation: 'fade',
          }}
        />
      </View>
    </View>
  );
}

export default function ReaderLayout() {
  return (
    <AppChromeProvider>
      <ReaderChrome />
    </AppChromeProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  body: { flex: 1 },
});
