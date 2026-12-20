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
import { Ionicons } from '@expo/vector-icons';
import { useSQLiteContext } from 'expo-sqlite';
import { MenuCheckbox } from '@/components/MenuCheckbox';
import { useLocale } from '@/context/LocaleContext';
import { useTheme } from '@/context/ThemeContext';
import {
  createAutomation,
  deleteAutomation,
  getAutomation,
  updateAutomation,
} from '@/db/automations';
import { createTag, listTags, type Tag } from '@/db/tags';
import { applyAutomationToStoredArticles } from '@/services/automations';
import { confirmAction } from '@/utils/confirm';

type Props = {
  visible: boolean;
  automationId: number | null;
  initialQuery?: string;
  onClose: () => void;
  onChanged: () => void;
};

export function AutomationEditModal({
  visible,
  automationId,
  initialQuery,
  onClose,
  onChanged,
}: Props) {
  const db = useSQLiteContext();
  const { t } = useLocale();
  const { colors } = useTheme();
  const editing = automationId != null && Number.isFinite(automationId);

  const [query, setQuery] = useState('');
  const [tags, setTags] = useState<Tag[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [notify, setNotify] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [promptOpen, setPromptOpen] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [promptError, setPromptError] = useState<string | null>(null);
  const queryRef = useRef<ComponentRef<typeof TextInput>>(null);
  const newTagInputRef = useRef<ComponentRef<typeof TextInput>>(null);

  const focusQuery = () => {
    requestAnimationFrame(() => {
      queryRef.current?.focus();
    });
  };

  const focusNewTagInput = () => {
    requestAnimationFrame(() => {
      newTagInputRef.current?.focus();
    });
  };

  const load = useCallback(async () => {
    const allTags = await listTags(db);
    setTags(allTags);
    setError(null);
    setPromptOpen(false);
    setDraftName('');
    setPromptError(null);
    if (automationId == null || !Number.isFinite(automationId)) {
      setQuery(initialQuery?.trim() ?? '');
      setSelected([]);
      setNotify(false);
      return;
    }
    const rule = await getAutomation(db, automationId);
    setQuery(rule?.query ?? '');
    setSelected(rule?.tag_ids ?? []);
    setNotify(Boolean(rule?.notify));
  }, [automationId, db, initialQuery]);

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
    if (!visible || promptOpen) return;
    const timer = setTimeout(() => {
      queryRef.current?.focus();
    }, 50);
    return () => clearTimeout(timer);
  }, [visible, promptOpen]);

  useEffect(() => {
    if (!promptOpen) return;
    const timer = setTimeout(() => {
      newTagInputRef.current?.focus();
    }, 50);
    return () => clearTimeout(timer);
  }, [promptOpen]);

  const toggle = (id: number) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((value) => value !== id) : [...prev, id]
    );
    setError(null);
  };

  const onCreateTag = async () => {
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
    setSelected((prev) => (prev.includes(created.id) ? prev : [...prev, created.id]));
    setPromptOpen(false);
    setDraftName('');
    setPromptError(null);
    setError(null);
  };

  const onSave = async () => {
    const trimmed = query.trim();
    if (!trimmed) {
      setError(t('emptyAutomationQuery'));
      return;
    }
    if (selected.length === 0) {
      setError(t('automationNeedsTag'));
      return;
    }
    let id = automationId;
    if (editing && id != null) {
      const ok = await updateAutomation(db, id, trimmed, selected, notify);
      if (!ok) {
        setError(t('emptyAutomationQuery'));
        return;
      }
    } else {
      id = await createAutomation(db, trimmed, selected, notify);
      if (id == null) {
        setError(t('emptyAutomationQuery'));
        return;
      }
    }
    await applyAutomationToStoredArticles(db, id);
    onChanged();
    onClose();
  };

  const onDelete = async () => {
    if (!editing || automationId == null) return;
    const ok = await confirmAction({
      title: t('deleteAutomation'),
      message: t('deleteAutomationConfirm', { query: query.trim() || query }),
      confirmLabel: t('delete'),
      cancelLabel: t('cancel'),
      destructive: true,
    });
    if (!ok) return;
    await deleteAutomation(db, automationId);
    onChanged();
    onClose();
  };

  if (!visible) return null;

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onShow={focusQuery}
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[styles.card, { backgroundColor: colors.surface }]}
          onPress={(e) => e.stopPropagation()}
        >
          <Text style={[styles.headerTitle, { color: colors.text }]}>
            {editing ? t('editAutomation') : t('addAutomation')}
          </Text>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            {t('automationQuery')}
          </Text>
          <TextInput
            ref={queryRef}
            value={query}
            onChangeText={(value) => {
              setQuery(value);
              setError(null);
            }}
            placeholder={t('automationQuery')}
            placeholderTextColor={colors.textMuted}
            autoFocus
            style={[
              styles.input,
              {
                color: colors.text,
                backgroundColor: colors.background,
                borderColor: colors.border,
              },
            ]}
          />
          <Text style={[styles.hint, { color: colors.textMuted }]}>
            {t('automationQueryHint')}
          </Text>

          <View style={styles.tagsHeader}>
            <Text style={[styles.sectionTitle, styles.tagsTitle, { color: colors.text }]}>
              {t('tags')}
            </Text>
            <Pressable
              onPress={() => {
                setDraftName('');
                setPromptError(null);
                setPromptOpen(true);
              }}
              hitSlop={8}
              accessibilityLabel={t('newTag')}
              style={styles.addTagBtn}
            >
              <Ionicons name="add" size={22} color={colors.textSecondary} />
            </Pressable>
          </View>
          <View style={[styles.tagGroup, { borderColor: colors.border }]}>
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
                tags.map((item, index) => {
                  const checked = selected.includes(item.id);
                  return (
                    <Pressable
                      key={item.id}
                      style={[
                        styles.row,
                        {
                          borderBottomColor: colors.border,
                          borderBottomWidth:
                            index === tags.length - 1 ? 0 : StyleSheet.hairlineWidth,
                        },
                      ]}
                      onPress={() => toggle(item.id)}
                    >
                      <MenuCheckbox checked={checked} />
                      <Text style={[styles.label, { color: colors.text }]}>{item.name}</Text>
                    </Pressable>
                  );
                })
              )}
            </ScrollView>
          </View>

          <Text style={[styles.sectionTitle, styles.notifyTitle, { color: colors.text }]}>
            {t('settingsNotifications')}
          </Text>
          <Pressable
            style={styles.notifyRow}
            onPress={() => setNotify((value) => !value)}
          >
            <MenuCheckbox checked={notify} />
            <Text style={[styles.label, { color: colors.text }]}>{t('automationNotify')}</Text>
          </Pressable>

          {error ? (
            <Text style={[styles.error, { color: colors.danger }]}>{error}</Text>
          ) : null}

          <View style={styles.actions}>
            {editing ? (
              <Pressable onPress={() => void onDelete()} hitSlop={8}>
                <Text style={[styles.actionText, { color: colors.danger }]}>
                  {t('delete').toUpperCase()}
                </Text>
              </Pressable>
            ) : null}
            <View style={styles.actionSpacer} />
            <Pressable onPress={onClose} hitSlop={8}>
              <Text style={[styles.actionText, { color: colors.textSecondary }]}>
                {t('cancel').toUpperCase()}
              </Text>
            </Pressable>
            <Pressable onPress={() => void onSave()} hitSlop={8}>
              <Text style={[styles.actionText, { color: colors.primary, fontWeight: '700' }]}>
                {t('save').toUpperCase()}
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
              onSubmitEditing={() => void onCreateTag()}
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
              <Pressable onPress={() => void onCreateTag()} hitSlop={8}>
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
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 2,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  hint: {
    fontSize: 12,
    marginTop: 6,
  },
  tagsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
    marginBottom: 8,
  },
  tagsTitle: {
    flex: 1,
    marginBottom: 0,
  },
  addTagBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagGroup: {
    borderWidth: 1,
    borderRadius: 2,
    paddingHorizontal: 12,
  },
  list: {
    maxHeight: 220,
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
  },
  notifyTitle: {
    marginTop: 24,
  },
  notifyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 4,
  },
  label: {
    flex: 1,
    fontSize: 16,
  },
  error: {
    fontSize: 12,
    marginTop: 8,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginTop: 20,
  },
  actionSpacer: { flex: 1 },
  actionText: {
    fontSize: 14,
    letterSpacing: 0.3,
  },
  promptActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 24,
    marginTop: 20,
  },
});
