import { useCallback, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSQLiteContext } from 'expo-sqlite';
import { Ionicons } from '@expo/vector-icons';
import { AppBar, AppBarIconButton } from '@/components/AppBar';
import { AppSwitch } from '@/components/AppSwitch';
import { AutomationEditModal } from '@/components/AutomationEditModal';
import { AutomationsOverflowMenu } from '@/components/AutomationsOverflowMenu';
import { EditIcon } from '@/components/EditIcon';
import { EphemeralToast } from '@/components/EphemeralToast';
import { MenuCheckbox } from '@/components/MenuCheckbox';
import { useLocale } from '@/context/LocaleContext';
import { useTheme } from '@/context/ThemeContext';
import {
  deleteAutomations,
  listAutomations,
  setAutomationsEnabled,
  type AutomationWithTags,
} from '@/db/automations';
import { applyAutomationToStoredArticles } from '@/services/automations';
import { confirmAction } from '@/utils/confirm';
import { safeBack } from '@/utils/navigation';

export default function AutomationsScreen() {
  const db = useSQLiteContext();
  const { t } = useLocale();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [rules, setRules] = useState<AutomationWithTags[]>([]);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const params = useLocalSearchParams<{ id?: string; q?: string }>();
  const paramEditId = (() => {
    if (!params.id) return null;
    const id = Number(params.id);
    return Number.isFinite(id) && id > 0 ? id : null;
  })();
  const paramCreateQuery = typeof params.q === 'string' ? params.q.trim() : '';

  const load = useCallback(async () => {
    setRules(await listAutomations(db));
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const exitSelection = () => {
    setSelecting(false);
    setSelectedIds([]);
  };

  const openCreate = () => {
    setEditId(null);
    setEditorOpen(true);
  };

  const openEdit = (id: number) => {
    setEditId(id);
    setEditorOpen(true);
  };

  const closeEditor = () => {
    setEditorOpen(false);
    setEditId(null);
    if (params.id || params.q) {
      router.setParams({
        ...(params.id ? { id: '' } : {}),
        ...(params.q ? { q: '' } : {}),
      });
    }
  };

  const editorVisible = editorOpen || paramEditId != null || paramCreateQuery.length > 0;
  const activeEditId = editorOpen ? editId : paramEditId;
  const createQuery = activeEditId == null ? paramCreateQuery : '';

  const toggleSelected = (id: number) => {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id]
    );
  };

  const onToggleEnabled = async (item: AutomationWithTags, enabled: boolean) => {
    await setAutomationsEnabled(db, [item.id], enabled);
    if (enabled) {
      await applyAutomationToStoredArticles(db, item.id);
    }
    await load();
    setToast(enabled ? t('automationActivated') : t('automationDeactivated'));
  };

  const finishBulk = async () => {
    await load();
    exitSelection();
  };

  const onBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    const ok = await confirmAction({
      title: t('deleteAutomation'),
      message: t('deleteAutomationsConfirm', { count: selectedIds.length }),
      confirmLabel: t('delete'),
      cancelLabel: t('cancel'),
      destructive: true,
    });
    if (!ok) return;
    await deleteAutomations(db, selectedIds);
    await finishBulk();
  };

  const onBulkEnabled = async (enabled: boolean) => {
    if (selectedIds.length === 0) return;
    const ids = [...selectedIds];
    await setAutomationsEnabled(db, ids, enabled);
    if (enabled) {
      for (const id of ids) {
        await applyAutomationToStoredArticles(db, id);
      }
    }
    await finishBulk();
  };

  const onBack = () => {
    if (selecting) {
      exitSelection();
      return;
    }
    safeBack();
  };

  const showFooter = selecting;
  const hasSelection = selectedIds.length > 0;
  const selectedRules = rules.filter((rule) => selectedIds.includes(rule.id));
  const deleteDisabled = !hasSelection;
  const activateDisabled =
    !hasSelection || selectedRules.every((rule) => !!rule.enabled);
  const deactivateDisabled =
    !hasSelection || selectedRules.every((rule) => !rule.enabled);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppBar
        title={t('automations')}
        leftIcon="arrow-back"
        onLeftPress={onBack}
        right={
          <>
            <AppBarIconButton
              name="add"
              onPress={openCreate}
              accessibilityLabel={t('addAutomation')}
            />
            <AppBarIconButton
              name="ellipsis-vertical"
              onPress={() => setMenuOpen(true)}
            />
          </>
        }
      />
      <FlatList
        data={rules}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={showFooter ? styles.listWithBar : undefined}
        ListEmptyComponent={
          <Text style={[styles.empty, { color: colors.textSecondary }]}>
            {t('noAutomations')}
          </Text>
        }
        renderItem={({ item }) => {
          const checked = selectedIds.includes(item.id);
          const inactive = !item.enabled;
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
                onPress={() => (selecting ? toggleSelected(item.id) : openEdit(item.id))}
              >
                <Text
                  style={[
                    styles.query,
                    { color: inactive ? colors.textMuted : colors.text },
                  ]}
                  numberOfLines={1}
                >
                  {item.query}
                </Text>
                <Text
                  style={[
                    styles.tags,
                    { color: inactive ? colors.textMuted : colors.textSecondary },
                  ]}
                  numberOfLines={1}
                >
                  {item.tag_names}
                </Text>
              </Pressable>
              <Pressable
                style={styles.editBtn}
                onPress={() => openEdit(item.id)}
                hitSlop={8}
                accessibilityLabel={t('editAutomation')}
              >
                <EditIcon dimmed={inactive} />
              </Pressable>
              <AppSwitch
                value={!!item.enabled}
                onValueChange={(enabled) => void onToggleEnabled(item, enabled)}
                variant="surface"
                size="settings"
              />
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
                styles.actionText,
                { color: deleteDisabled ? colors.textMuted : colors.danger },
              ]}
            >
              {t('delete').toUpperCase()}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => void onBulkEnabled(true)}
            disabled={activateDisabled}
            hitSlop={8}
            style={[
              styles.actionBtn,
              { borderColor: colors.border, backgroundColor: colors.surface },
              activateDisabled && styles.actionBtnDisabled,
            ]}
          >
            <Text
              style={[
                styles.actionText,
                { color: activateDisabled ? colors.textMuted : colors.primary },
              ]}
            >
              {t('activate').toUpperCase()}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => void onBulkEnabled(false)}
            disabled={deactivateDisabled}
            hitSlop={8}
            style={[
              styles.actionBtn,
              { borderColor: colors.border, backgroundColor: colors.surface },
              deactivateDisabled && styles.actionBtnDisabled,
            ]}
          >
            <Text
              style={[
                styles.actionText,
                { color: deactivateDisabled ? colors.textMuted : colors.primary },
              ]}
            >
              {t('deactivate').toUpperCase()}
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
      {editorVisible ? (
        <AutomationEditModal
          key={`${activeEditId ?? 'new'}:${createQuery}`}
          visible
          automationId={activeEditId}
          initialQuery={createQuery}
          onClose={closeEditor}
          onChanged={() => void load()}
        />
      ) : null}
      <AutomationsOverflowMenu
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        onEditAll={() => {
          setSelecting(true);
          setSelectedIds([]);
        }}
        onHelp={() => setHelpOpen(true)}
      />
      <Modal
        visible={helpOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setHelpOpen(false)}
      >
        <Pressable style={styles.helpBackdrop} onPress={() => setHelpOpen(false)}>
          <Pressable
            style={[styles.helpCard, { backgroundColor: colors.surface }]}
            onPress={(e) => e.stopPropagation()}
          >
            <Text style={[styles.helpTitle, { color: colors.text }]}>{t('help')}</Text>
            <Text style={[styles.helpBody, { color: colors.textSecondary }]}>
              {t('automationsHelp')}
            </Text>
            <Pressable
              onPress={() => setHelpOpen(false)}
              hitSlop={8}
              style={styles.helpClose}
            >
              <Text style={[styles.actionText, { color: colors.primary }]}>
                {t('close').toUpperCase()}
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
      <EphemeralToast message={toast} onDismiss={() => setToast(null)} />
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
    paddingRight: 8,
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
    paddingVertical: 12,
    paddingRight: 4,
  },
  query: {
    fontSize: 16,
  },
  tags: {
    fontSize: 13,
    marginTop: 2,
  },
  editBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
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
  actionText: {
    fontSize: 14,
    fontWeight: '700',
  },
  helpBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    padding: 24,
  },
  helpCard: {
    borderRadius: 4,
    padding: 20,
    maxWidth: 420,
    width: '100%',
    alignSelf: 'center',
  },
  helpTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12,
  },
  helpBody: {
    fontSize: 15,
    lineHeight: 22,
  },
  helpClose: {
    alignSelf: 'flex-end',
    marginTop: 16,
    paddingVertical: 8,
  },
});
