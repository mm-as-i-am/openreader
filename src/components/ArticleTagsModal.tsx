import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { MenuCheckbox } from '@/components/MenuCheckbox';
import { useLocale } from '@/context/LocaleContext';
import { useTheme } from '@/context/ThemeContext';
import {
  createTag,
  listTagIdsForItem,
  listTags,
  setItemTags,
  type Tag,
} from '@/db/tags';
import { saveArticleForOffline } from '@/services/itemCache';

type Props = {
  visible: boolean;
  itemId: number | null;
  onClose: () => void;
};

export function ArticleTagsModal({ visible, itemId, onClose }: Props) {
  const db = useSQLiteContext();
  const { t } = useLocale();
  const { colors } = useTheme();

  const [tags, setTags] = useState<Tag[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [promptOpen, setPromptOpen] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [promptError, setPromptError] = useState<string | null>(null);
  const autoOpenedNewTagRef = useRef(false);
  const selectedRef = useRef<number[]>([]);
  const persistQueueRef = useRef(Promise.resolve());
  const newTagInputRef = useRef<ComponentRef<typeof TextInput>>(null);

  const focusNewTagInput = () => {
    requestAnimationFrame(() => {
      newTagInputRef.current?.focus();
    });
  };

  const persist = useCallback(
    (next: number[]) => {
      if (itemId == null || !Number.isFinite(itemId)) return;
      selectedRef.current = next;
      setSelected(next);
      persistQueueRef.current = persistQueueRef.current
        .catch(() => undefined)
        .then(async () => {
          await setItemTags(db, itemId, next);
          if (next.length > 0) {
            await saveArticleForOffline(db, itemId);
          }
        });
    },
    [db, itemId]
  );

  const load = useCallback(async () => {
    if (itemId == null || !Number.isFinite(itemId)) return;
    const [allTags, assigned] = await Promise.all([
      listTags(db),
      listTagIdsForItem(db, itemId),
    ]);
    setTags(allTags);
    selectedRef.current = assigned;
    setSelected(assigned);
    if (allTags.length === 0 && !autoOpenedNewTagRef.current) {
      autoOpenedNewTagRef.current = true;
      setDraftName('');
      setPromptError(null);
      setPromptOpen(true);
    }
  }, [db, itemId]);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) void load();
    });
    return () => {
      cancelled = true;
    };
  }, [visible, load]);

  useEffect(() => {
    if (!promptOpen) return;
    const timer = setTimeout(() => {
      newTagInputRef.current?.focus();
    }, 50);
    return () => clearTimeout(timer);
  }, [promptOpen]);

  const toggle = (id: number) => {
    const prev = selectedRef.current;
    const next = prev.includes(id)
      ? prev.filter((value) => value !== id)
      : [...prev, id];
    persist(next);
  };

  const handleClose = () => {
    autoOpenedNewTagRef.current = false;
    setPromptOpen(false);
    setDraftName('');
    setPromptError(null);
    void persistQueueRef.current.catch(() => undefined).then(() => onClose());
  };

  const onCreate = async () => {
    const name = draftName.trim();
    if (!name) {
      setPromptError(t('emptyTagName'));
      return;
    }
    const created = await createTag(db, name);
    if (!created) {
      setPromptError(t('emptyTagName'));
      return;
    }
    setTags((prev) =>
      prev.some((tag) => tag.id === created.id)
        ? prev
        : [...prev, created].sort((a, b) =>
            a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
          )
    );
    const next = selectedRef.current.includes(created.id)
      ? selectedRef.current
      : [...selectedRef.current, created.id];
    persist(next);
    setPromptOpen(false);
    setDraftName('');
    setPromptError(null);
  };

  if (!visible || itemId == null || !Number.isFinite(itemId)) return null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={handleClose}>
      <Pressable style={styles.backdrop} onPress={handleClose}>
        <Pressable
          style={[styles.card, { backgroundColor: colors.surface }]}
          onPress={(e) => e.stopPropagation()}
        >
          <Text style={[styles.headerTitle, { color: colors.text }]}>{t('addTag')}</Text>

          <ScrollView
            style={styles.list}
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled
          >
            {tags.length === 0 ? (
              <Text style={[styles.empty, { color: colors.textSecondary }]}>
                {t('noTags')}
              </Text>
            ) : (
              tags.map((item) => {
                const checked = selected.includes(item.id);
                return (
                  <Pressable
                    key={item.id}
                    style={[styles.row, { borderBottomColor: colors.border }]}
                    onPress={() => toggle(item.id)}
                  >
                    <MenuCheckbox checked={checked} />
                    <Text style={[styles.label, { color: colors.text }]}>{item.name}</Text>
                  </Pressable>
                );
              })
            )}
          </ScrollView>

          <Text style={[styles.hint, { color: colors.textMuted }]}>
            {t('addingTagSavesArticle')}
          </Text>

          <View style={styles.actions}>
            <Pressable
              onPress={() => {
                setDraftName('');
                setPromptError(null);
                setPromptOpen(true);
              }}
              hitSlop={8}
            >
              <Text style={[styles.actionText, { color: colors.primary }]}>
                {t('newTag').toUpperCase()}
              </Text>
            </Pressable>
            <View style={styles.actionSpacer} />
            <Pressable onPress={handleClose} hitSlop={8}>
              <Text
                style={[styles.actionText, { color: colors.primary, fontWeight: '700' }]}
              >
                {t('close').toUpperCase()}
              </Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>

      <Modal
        visible={promptOpen}
        transparent
        animationType="fade"
        onShow={focusNewTagInput}
        onRequestClose={() => setPromptOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setPromptOpen(false)}>
          <Pressable
            style={[styles.promptCard, { backgroundColor: colors.surface }]}
            onPress={(e) => e.stopPropagation()}
          >
            <Text style={[styles.headerTitle, { color: colors.text }]}>{t('newTag')}</Text>
            <TextInput
              ref={newTagInputRef}
              value={draftName}
              onChangeText={setDraftName}
              placeholder={t('tagName')}
              placeholderTextColor={colors.textMuted}
              autoFocus
              onSubmitEditing={() => void onCreate()}
              returnKeyType="done"
              blurOnSubmit
              style={[
                styles.input,
                {
                  color: colors.text,
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                },
              ]}
            />
            {promptError ? (
              <Text style={[styles.error, { color: colors.danger }]}>{promptError}</Text>
            ) : null}
            <View style={styles.promptActions}>
              <Pressable onPress={() => setPromptOpen(false)} hitSlop={8}>
                <Text style={[styles.actionText, { color: colors.textSecondary }]}>
                  {t('cancel').toUpperCase()}
                </Text>
              </Pressable>
              <Pressable onPress={() => void onCreate()} hitSlop={8}>
                <Text style={[styles.actionText, { color: colors.primary, fontWeight: '700' }]}>
                  {t('confirm').toUpperCase()}
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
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
    padding: 20,
    maxWidth: 420,
    width: '100%',
    alignSelf: 'center',
    maxHeight: '80%',
  },
  promptCard: {
    borderRadius: 4,
    padding: 20,
    maxWidth: 420,
    width: '100%',
    alignSelf: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12,
  },
  list: {
    maxHeight: 280,
  },
  empty: {
    textAlign: 'center',
    marginVertical: 16,
    fontSize: 15,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  label: {
    flex: 1,
    fontSize: 16,
  },
  hint: {
    fontSize: 12,
    marginTop: 10,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 20,
  },
  actionSpacer: { flex: 1 },
  actionText: {
    fontSize: 14,
    letterSpacing: 0.3,
  },
  input: {
    borderWidth: 1,
    borderRadius: 2,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  error: {
    fontSize: 12,
    marginTop: 8,
  },
  promptActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 24,
    marginTop: 20,
  },
});
