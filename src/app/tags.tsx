import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSQLiteContext } from 'expo-sqlite';
import { Ionicons } from '@expo/vector-icons';
import { AppBar, AppBarIconButton } from '@/components/AppBar';
import { EditIcon } from '@/components/EditIcon';
import { MenuCheckbox } from '@/components/MenuCheckbox';
import { TagAutomationWarningModal } from '@/components/TagAutomationWarningModal';
import { TagEditModal } from '@/components/TagEditModal';
import { TagsOverflowMenu } from '@/components/TagsOverflowMenu';
import { useLocale } from '@/context/LocaleContext';
import { useTheme } from '@/context/ThemeContext';
import { listAutomationsForTags, type AutomationWithTags } from '@/db/automations';
import {
  createTag,
  deleteTags,
  findTagByName,
  listTagsWithCounts,
  type TagWithCount,
} from '@/db/tags';
import { confirmAction } from '@/utils/confirm';
import { safeBack } from '@/utils/navigation';
import { openMatchingAutomations, tagAutomationWarningKey } from '@/utils/openAutomations';

export default function TagsScreen() {
  const db = useSQLiteContext();
  const { t } = useLocale();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [tags, setTags] = useState<TagWithCount[]>([]);
  const [editTag, setEditTag] = useState<TagWithCount | null>(null);
  const [promptOpen, setPromptOpen] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [promptError, setPromptError] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [automationMatches, setAutomationMatches] = useState<AutomationWithTags[] | null>(null);
  const newTagInputRef = useRef<ComponentRef<typeof TextInput>>(null);

  const load = useCallback(async () => {
    setTags(await listTagsWithCounts(db));
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const focusNewTagInput = () => {
    requestAnimationFrame(() => {
      newTagInputRef.current?.focus();
    });
  };

  useEffect(() => {
    if (!promptOpen) return;
    const timer = setTimeout(() => {
      newTagInputRef.current?.focus();
    }, 50);
    return () => clearTimeout(timer);
  }, [promptOpen]);

  const openPrompt = () => {
    setDraftName('');
    setPromptError(null);
    setPromptOpen(true);
  };

  const closePrompt = () => {
    setPromptOpen(false);
    setDraftName('');
    setPromptError(null);
  };

  const onCreate = async () => {
    const name = draftName.trim();
    if (!name) {
      setPromptError(t('emptyTagName'));
      return;
    }
    const existing = await findTagByName(db, name);
    if (existing) {
      setPromptError(t('tagExists'));
      return;
    }
    const created = await createTag(db, name);
    if (!created) {
      setPromptError(t('emptyTagName'));
      return;
    }
    closePrompt();
    await load();
  };

  const exitSelection = () => {
    setSelecting(false);
    setSelectedIds([]);
  };

  const toggleSelected = (id: number) => {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id]
    );
  };

  const finishBulkDelete = async () => {
    const ids = [...selectedIds];
    setAutomationMatches(null);
    await deleteTags(db, ids);
    await load();
    exitSelection();
  };

  const onBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    const matches = await listAutomationsForTags(db, selectedIds);
    if (matches.length > 0) {
      setAutomationMatches(matches);
      return;
    }
    const ok = await confirmAction({
      title: t('deleteTag'),
      message: t('deleteTagsConfirm', { count: selectedIds.length }),
      confirmLabel: t('delete'),
      cancelLabel: t('cancel'),
      destructive: true,
    });
    if (!ok) return;
    await finishBulkDelete();
  };

  const onBack = () => {
    if (selecting) {
      exitSelection();
      return;
    }
    safeBack();
  };

  const showFooter = selecting;
  const deleteDisabled = selectedIds.length === 0;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppBar
        title={t('tags')}
        leftIcon="arrow-back"
        onLeftPress={onBack}
        right={
          <>
            <AppBarIconButton
              name="add"
              onPress={openPrompt}
              accessibilityLabel={t('addTag')}
            />
            <AppBarIconButton
              name="ellipsis-vertical"
              onPress={() => setMenuOpen(true)}
            />
          </>
        }
      />
      <FlatList
        data={tags}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={showFooter ? styles.listWithBar : undefined}
        ListEmptyComponent={
          <Text style={[styles.empty, { color: colors.textSecondary }]}>{t('noTags')}</Text>
        }
        renderItem={({ item }) => {
          const checked = selectedIds.includes(item.id);
          return (
            <View
              style={[
                styles.row,
                { backgroundColor: colors.surface, borderBottomColor: colors.border },
              ]}
            >
              {selecting ? (
                <Pressable
                  style={styles.checkBtn}
                  onPress={() => toggleSelected(item.id)}
                  hitSlop={8}
                >
                  <MenuCheckbox checked={checked} />
                </Pressable>
              ) : null}
              <Pressable
                style={styles.main}
                onPress={() =>
                  selecting
                    ? toggleSelected(item.id)
                    : router.push({
                        pathname: '/articles',
                        params: { tagId: String(item.id) },
                      })
                }
              >
                <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
                  {item.name}
                </Text>
              </Pressable>
              <Pressable
                style={styles.editBtn}
                onPress={() => setEditTag(item)}
                hitSlop={8}
                accessibilityLabel={t('editTag')}
              >
                <EditIcon />
              </Pressable>
              <View style={[styles.badge, { backgroundColor: colors.badge }]}>
                <Text style={styles.badgeText}>{item.article_count}</Text>
              </View>
            </View>
          );
        }}
      />
      {showFooter ? (
        <View
          style={[
            styles.actionBar,
            {
              paddingBottom: Math.max(insets.bottom, 12),
              borderTopColor: colors.border,
            },
          ]}
        >
          <Pressable
            onPress={() => void onBulkDelete()}
            disabled={deleteDisabled}
            hitSlop={8}
            style={[
              styles.actionBtn,
              { borderColor: colors.border, backgroundColor: colors.surface },
              deleteDisabled && styles.actionBtnDisabled,
            ]}
          >
            <Text
              style={[
                styles.footerActionText,
                { color: deleteDisabled ? colors.textMuted : colors.danger },
              ]}
            >
              {t('delete').toUpperCase()}
            </Text>
          </Pressable>
          <Pressable
            onPress={exitSelection}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t('close')}
            style={[
              styles.closeBtn,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <Ionicons name="close" size={14} color={colors.textMuted} />
          </Pressable>
        </View>
      ) : null}
      {editTag ? (
        <TagEditModal
          key={editTag.id}
          visible
          tagId={editTag.id}
          initialName={editTag.name}
          onClose={() => setEditTag(null)}
          onChanged={() => void load()}
        />
      ) : null}
      <TagsOverflowMenu
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        onEditAll={() => {
          setSelecting(true);
          setSelectedIds([]);
        }}
      />
      <TagAutomationWarningModal
        visible={automationMatches != null}
        message={
          automationMatches
            ? t(tagAutomationWarningKey(true, automationMatches.length))
            : ''
        }
        matchCount={automationMatches?.length ?? 0}
        onOpenAutomation={() => {
          const matches = automationMatches ?? [];
          setAutomationMatches(null);
          openMatchingAutomations(matches);
        }}
        onDelete={() => void finishBulkDelete()}
        onDismiss={() => setAutomationMatches(null)}
      />

      <Modal
        visible={promptOpen}
        transparent
        animationType="fade"
        onShow={focusNewTagInput}
        onRequestClose={closePrompt}
      >
        <Pressable style={styles.backdrop} onPress={closePrompt}>
          <Pressable
            style={[styles.promptCard, { backgroundColor: colors.surface }]}
            onPress={(e) => e.stopPropagation()}
          >
            <Text style={[styles.headerTitle, { color: colors.text }]}>{t('newTag')}</Text>
            <TextInput
              ref={newTagInputRef}
              value={draftName}
              onChangeText={(value) => {
                setDraftName(value);
                setPromptError(null);
              }}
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
              <Pressable onPress={closePrompt} hitSlop={8}>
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
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  empty: {
    textAlign: 'center',
    marginTop: 40,
    fontSize: 15,
  },
  listWithBar: {
    paddingBottom: 72,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingRight: 16,
  },
  checkBtn: {
    width: 40,
    height: 40,
    marginLeft: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  main: {
    flex: 1,
    paddingLeft: 16,
    paddingVertical: 14,
    paddingRight: 4,
  },
  name: {
    fontSize: 16,
  },
  editBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    minWidth: 28,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    alignItems: 'center',
  },
  badgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  actionBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 12,
    paddingHorizontal: 8,
    backgroundColor: 'transparent',
    borderTopWidth: 1,
    overflow: 'visible',
    zIndex: 10,
  },
  closeBtn: {
    position: 'absolute',
    top: -12,
    right: 12,
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 11,
  },
  actionBtn: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: 4,
  },
  actionBtnDisabled: {
    opacity: 0.45,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    padding: 24,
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
  actionText: {
    fontSize: 14,
    letterSpacing: 0.3,
  },
  footerActionText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
