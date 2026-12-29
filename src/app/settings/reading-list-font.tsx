import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppBar } from '@/components/AppBar';
import { SettingsOptionPicker } from '@/components/settings/SettingsOptionPicker';
import {
  SettingsItems,
  SettingsNavRow,
  SettingsScreenBody,
} from '@/components/settings/SettingsRows';
import { useLocale } from '@/context/LocaleContext';
import { usePrefs, type ArticleFont } from '@/context/PrefsContext';
import { useTheme } from '@/context/ThemeContext';
import {
  ARTICLE_FONTS,
  articleFontFamily,
  articleFontLabel,
} from '@/utils/articleFont';
import { safeBack } from '@/utils/navigation';

export default function SettingsListFontScreen() {
  const { t } = useLocale();
  const { colors } = useTheme();
  const {
    listFont,
    setListFont,
    listFontSizeStep,
    setListFontSizeStep,
    listLineHeightStep,
    setListLineHeightStep,
  } = usePrefs();
  const [fontOpen, setFontOpen] = useState(false);

  return (
    <SettingsScreenBody>
      <AppBar
        title={t('listFont')}
        leftIcon="arrow-back"
        onLeftPress={() => safeBack()}
      />
      <ScrollView>
        <SettingsItems>
          <SettingsNavRow
            title={t('fonts')}
            hint={t('listFontHint')}
            value={articleFontLabel(listFont, t)}
            onPress={() => setFontOpen(true)}
          />
          <View
            style={[
              styles.stepperRow,
              { backgroundColor: colors.surface, borderBottomColor: colors.border },
            ]}
          >
            <Text style={[styles.stepperTitle, { color: colors.text }]}>
              {t('fontSize')}
            </Text>
            <View style={styles.stepper}>
              <Pressable
                style={[styles.stepBtn, { borderColor: colors.border }]}
                onPress={() => setListFontSizeStep(listFontSizeStep - 1)}
              >
                <Text style={[styles.smallA, { color: colors.text }]}>A</Text>
              </Pressable>
              <Text style={[styles.stepValue, { color: colors.text }]}>
                {listFontSizeStep}
              </Text>
              <Pressable
                style={[styles.stepBtn, { borderColor: colors.border }]}
                onPress={() => setListFontSizeStep(listFontSizeStep + 1)}
              >
                <Text style={[styles.bigA, { color: colors.text }]}>A</Text>
              </Pressable>
            </View>
          </View>
          <View
            style={[
              styles.stepperRow,
              { backgroundColor: colors.surface, borderBottomColor: colors.border },
            ]}
          >
            <Text style={[styles.stepperTitle, { color: colors.text }]}>
              {t('lineHeight')}
            </Text>
            <View style={styles.stepper}>
              <Pressable
                style={[styles.stepBtn, { borderColor: colors.border }]}
                onPress={() => setListLineHeightStep(listLineHeightStep - 1)}
              >
                <Text style={{ color: colors.text }}>−</Text>
              </Pressable>
              <Text style={[styles.stepValue, { color: colors.text }]}>
                {listLineHeightStep}
              </Text>
              <Pressable
                style={[styles.stepBtn, { borderColor: colors.border }]}
                onPress={() => setListLineHeightStep(listLineHeightStep + 1)}
              >
                <Text style={{ color: colors.text }}>+</Text>
              </Pressable>
            </View>
          </View>
        </SettingsItems>
      </ScrollView>

      <SettingsOptionPicker<ArticleFont>
        visible={fontOpen}
        title={t('fonts')}
        selected={listFont}
        options={ARTICLE_FONTS.map((value) => ({
          value,
          label: articleFontLabel(value, t),
          fontFamily: articleFontFamily(value),
        }))}
        onSelect={setListFont}
        onClose={() => setFontOpen(false)}
      />
    </SettingsScreenBody>
  );
}

const styles = StyleSheet.create({
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 60,
    paddingHorizontal: 4,
    paddingVertical: 7,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 14,
  },
  stepperTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '400',
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepBtn: {
    width: 40,
    height: 40,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallA: {
    fontSize: 14,
    fontWeight: '600',
  },
  bigA: {
    fontSize: 22,
    fontWeight: '700',
  },
  stepValue: {
    minWidth: 24,
    textAlign: 'center',
    fontWeight: '600',
  },
});
