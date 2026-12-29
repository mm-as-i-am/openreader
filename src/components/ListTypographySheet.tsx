import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SettingsOptionPicker } from '@/components/settings/SettingsOptionPicker';
import { useLocale } from '@/context/LocaleContext';
import { usePrefs, type ArticleFont } from '@/context/PrefsContext';
import { useTheme } from '@/context/ThemeContext';
import {
  ARTICLE_FONTS,
  articleFontFamily,
  articleFontLabel,
} from '@/utils/articleFont';

type Props = {
  visible: boolean;
  onClose: () => void;
};

export function ListTypographySheet({ visible, onClose }: Props) {
  const { t } = useLocale();
  const { colors } = useTheme();
  const {
    listFontSizeStep,
    setListFontSizeStep,
    listLineHeightStep,
    setListLineHeightStep,
    listFont,
    setListFont,
  } = usePrefs();
  const [fontPickerOpen, setFontPickerOpen] = useState(false);
  const selectedFamily = articleFontFamily(listFont);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[styles.sheet, { backgroundColor: colors.surface }]}
          onPress={(e) => e.stopPropagation()}
        >
          <Text style={[styles.title, { color: colors.text }]}>{t('listFont')}</Text>

          <View style={styles.row}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>{t('fonts')}</Text>
            <Pressable
              style={[
                styles.dropdown,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                },
              ]}
              onPress={() => setFontPickerOpen(true)}
            >
              <Text
                style={[
                  styles.dropdownValue,
                  { color: colors.text },
                  selectedFamily ? { fontFamily: selectedFamily } : null,
                ]}
                numberOfLines={1}
              >
                {articleFontLabel(listFont, t)}
              </Text>
              <Ionicons name="caret-down" size={14} color={colors.textSecondary} />
            </Pressable>
          </View>

          <View style={styles.row}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>{t('fontSize')}</Text>
            <View style={styles.stepper}>
              <Pressable
                style={[styles.stepBtn, { borderColor: colors.border }]}
                onPress={() => setListFontSizeStep(listFontSizeStep - 1)}
              >
                <Text style={[styles.smallA, { color: colors.text }]}>A</Text>
              </Pressable>
              <Text style={[styles.value, { color: colors.text }]}>{listFontSizeStep}</Text>
              <Pressable
                style={[styles.stepBtn, { borderColor: colors.border }]}
                onPress={() => setListFontSizeStep(listFontSizeStep + 1)}
              >
                <Text style={[styles.bigA, { color: colors.text }]}>A</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.row}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>{t('lineHeight')}</Text>
            <View style={styles.stepper}>
              <Pressable
                style={[styles.stepBtn, { borderColor: colors.border }]}
                onPress={() => setListLineHeightStep(listLineHeightStep - 1)}
              >
                <Text style={{ color: colors.text }}>−</Text>
              </Pressable>
              <Text style={[styles.value, { color: colors.text }]}>{listLineHeightStep}</Text>
              <Pressable
                style={[styles.stepBtn, { borderColor: colors.border }]}
                onPress={() => setListLineHeightStep(listLineHeightStep + 1)}
              >
                <Text style={{ color: colors.text }}>+</Text>
              </Pressable>
            </View>
          </View>
        </Pressable>
      </Pressable>
      <SettingsOptionPicker<ArticleFont>
        visible={fontPickerOpen}
        title={t('fonts')}
        selected={listFont}
        options={ARTICLE_FONTS.map((value) => ({
          value,
          label: articleFontLabel(value, t),
          fontFamily: articleFontFamily(value),
        }))}
        onSelect={setListFont}
        onClose={() => setFontPickerOpen(false)}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  sheet: {
    padding: 20,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  label: {
    fontSize: 15,
    marginRight: 12,
  },
  dropdown: {
    flex: 1,
    marginLeft: 'auto',
    borderWidth: 1,
    borderRadius: 2,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dropdownValue: {
    flex: 1,
    fontSize: 15,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 'auto',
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
  value: {
    minWidth: 24,
    textAlign: 'center',
    fontWeight: '600',
  },
});
