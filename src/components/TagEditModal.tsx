import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { TagAutomationWarningModal } from '@/components/TagAutomationWarningModal';
import { useLocale } from '@/context/LocaleContext';
import { useTheme } from '@/context/ThemeContext';
import { listAutomationsForTags, type AutomationWithTags } from '@/db/automations';
import { deleteTag, getTag, renameTag } from '@/db/tags';
import { confirmAction } from '@/utils/confirm';
import { openMatchingAutomations, tagAutomationWarningKey } from '@/utils/openAutomations';

type Props = {
  visible: boolean;
  tagId: number | null;
  initialName?: string;
  onClose: () => void;
  onChanged: () => void;
};

export function TagEditModal({
  visible,
  tagId,
  initialName = '',
  onClose,
  onChanged,
}: Props) {
  const db = useSQLiteContext();
  const { t } = useLocale();
  const { colors } = useTheme();
  const [name, setName] = useState(initialName);
  const [error, setError] = useState<string | null>(null);
  const [automationMatches, setAutomationMatches] = useState<AutomationWithTags[] | null>(null);
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);

  const focusInput = () => {
    requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  };

  const load = useCallback(async () => {
    if (tagId == null || !Number.isFinite(tagId)) return;
    const tag = await getTag(db, tagId);
    setName(tag?.name ?? '');
    setError(null);
  }, [db, tagId]);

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
    if (!visible) return;
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 50);
    return () => clearTimeout(timer);
  }, [visible]);

  const onSave = async () => {
    if (tagId == null || !Number.isFinite(tagId)) return;
    const result = await renameTag(db, tagId, name);
    if (result === 'empty') {
      setError(t('emptyTagName'));
      return;
    }
    if (result === 'duplicate') {
      setError(t('tagExists'));
      return;
    }
    onChanged();
    onClose();
  };

  const finishDelete = async () => {
    if (tagId == null || !Number.isFinite(tagId)) return;
    await deleteTag(db, tagId);
    setAutomationMatches(null);
    onChanged();
    onClose();
  };

  const onDelete = async () => {
    if (tagId == null || !Number.isFinite(tagId)) return;
    const matches = await listAutomationsForTags(db, [tagId]);
    if (matches.length > 0) {
      setAutomationMatches(matches);
      return;
    }
    const ok = await confirmAction({
      title: t('deleteTag'),
      message: t('deleteTagConfirm', { name }),
      confirmLabel: t('delete'),
      cancelLabel: t('cancel'),
      destructive: true,
    });
    if (!ok) return;
    await finishDelete();
  };

  if (!visible || tagId == null || !Number.isFinite(tagId)) return null;

  return (
    <>
    <Modal
      visible
      transparent
      animationType="fade"
      onShow={focusInput}
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[styles.card, { backgroundColor: colors.surface }]}
          onPress={(e) => e.stopPropagation()}
        >
          <Text style={[styles.headerTitle, { color: colors.text }]}>{t('editTag')}</Text>
          <TextInput
            ref={inputRef}
            value={name}
            onChangeText={(value) => {
              setName(value);
              setError(null);
            }}
            placeholder={t('tagName')}
            placeholderTextColor={colors.textMuted}
            autoFocus
            onSubmitEditing={() => void onSave()}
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
          {error ? (
            <Text style={[styles.error, { color: colors.danger }]}>{error}</Text>
          ) : null}
          <View style={styles.actions}>
            <Pressable onPress={() => void onDelete()} hitSlop={8}>
              <Text style={[styles.actionText, { color: colors.danger }]}>
                {t('delete').toUpperCase()}
              </Text>
            </Pressable>
            <View style={styles.spacer} />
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
    </Modal>
    <TagAutomationWarningModal
      visible={automationMatches != null}
      message={
        automationMatches
          ? t(tagAutomationWarningKey(false, automationMatches.length))
          : ''
      }
      matchCount={automationMatches?.length ?? 0}
      onOpenAutomation={() => {
        const matches = automationMatches ?? [];
        setAutomationMatches(null);
        onClose();
        openMatchingAutomations(matches);
      }}
      onDelete={() => void finishDelete()}
      onDismiss={() => setAutomationMatches(null)}
    />
    </>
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
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12,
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
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
    marginTop: 20,
  },
  spacer: { flex: 1 },
  actionText: {
    fontSize: 14,
    letterSpacing: 0.3,
  },
});
