import { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAppLock } from '@/components/AppLockGate';
import { useLocale } from '@/context/LocaleContext';
import { usePrefs } from '@/context/PrefsContext';
import { useTheme } from '@/context/ThemeContext';
import releaseNotes from '@/generated/releaseNotes.json';

const STORAGE_KEY = 'feedr.whatsNewSeenTag';

type ReleaseNotes = {
  tag: string;
  version: string;
  notes: string[];
};

const notesData = releaseNotes as ReleaseNotes;

export function WhatsNewHost() {
  const { t } = useLocale();
  const { colors } = useTheme();
  const { ready, introCompleted } = usePrefs();
  const { contentVisible } = useAppLock();
  const [visible, setVisible] = useState(false);

  const tag = notesData.tag?.trim() ?? '';
  const version = notesData.version?.trim() || tag.replace(/^v/, '');
  const notes = Array.isArray(notesData.notes)
    ? notesData.notes.map((note) => String(note).trim()).filter(Boolean)
    : [];

  useEffect(() => {
    if (!ready || !introCompleted || !contentVisible) return;
    if (!tag || notes.length === 0) return;
    let cancelled = false;
    void AsyncStorage.getItem(STORAGE_KEY).then((seen) => {
      if (!cancelled && seen !== tag) setVisible(true);
    });
    return () => {
      cancelled = true;
    };
  }, [ready, introCompleted, contentVisible, tag, notes.length]);

  const dismiss = () => {
    setVisible(false);
    if (tag) void AsyncStorage.setItem(STORAGE_KEY, tag);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={dismiss}
    >
      <Pressable style={styles.backdrop} onPress={dismiss}>
        <Pressable
          style={[styles.card, { backgroundColor: colors.surface }]}
          onPress={(e) => e.stopPropagation()}
        >
          <Text style={[styles.title, { color: colors.text }]}>
            {t('whatsNewTitle', { version })}
          </Text>
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
          >
            {notes.map((note, index) => (
              <View key={`${index}-${note}`} style={styles.bulletRow}>
                <Text style={[styles.bullet, { color: colors.text }]}>•</Text>
                <Text style={[styles.note, { color: colors.text }]}>{note}</Text>
              </View>
            ))}
          </ScrollView>
          <Pressable onPress={dismiss} style={styles.doneBtn} hitSlop={8}>
            <Text style={[styles.doneLabel, { color: colors.primary }]}>
              {t('done').toUpperCase()}
            </Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    borderRadius: 4,
    paddingTop: 20,
    paddingBottom: 12,
    maxWidth: 420,
    width: '100%',
    maxHeight: '80%',
    alignSelf: 'center',
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  scroll: {
    flexGrow: 0,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 8,
    gap: 8,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  bullet: {
    fontSize: 15,
    lineHeight: 22,
  },
  note: {
    flex: 1,
    fontSize: 15,
    lineHeight: 22,
  },
  doneBtn: {
    alignSelf: 'flex-end',
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  doneLabel: {
    fontSize: 14,
    letterSpacing: 0.3,
    fontWeight: '700',
  },
});
