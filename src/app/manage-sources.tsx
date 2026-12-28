import { useCallback, useState, type ReactNode } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AppBar, AppBarIconButton } from '@/components/AppBar';
import { EditIcon } from '@/components/EditIcon';
import { DeleteFeedsModal, useDeleteFeedsProgress } from '@/components/DeleteFeedsModal';
import { FeedEditModal } from '@/components/FeedEditModal';
import { FeedListRow } from '@/components/FeedListRow';
import { MenuCheckbox } from '@/components/MenuCheckbox';
import { OpmlImportModal, useOpmlImport } from '@/components/OpmlImportModal';
import { useLocale } from '@/context/LocaleContext';
import { usePrefs, type FeedSortMode } from '@/context/PrefsContext';
import { useTheme } from '@/context/ThemeContext';
import { listFeeds, reorderFeeds, updateFeedSettings } from '@/db/feeds';
import type { Feed } from '@/db/types';
import { removeFeed } from '@/services/feedManage';
import { findFeedIconFromSite } from '@/services/icons';
import { enqueueUnreadCacheForFeed } from '@/services/itemCache';
import { hapticContextMenu } from '@/utils/haptics';
import { pickBackupFolder, writeOpmlToFolder } from '@/services/backup';
import { exportOpml } from '@/services/opml';
import { confirmAction } from '@/utils/confirm';
import { safeBack } from '@/utils/navigation';
import { readPickedDocumentText } from '@/utils/pickedFile';

const SORT_OPTIONS: FeedSortMode[] = [
  'dateNewest',
  'dateOldest',
  'az',
  'za',
  'custom',
];

const ROW_H = 52;

function sortLabel(
  mode: FeedSortMode,
  t: (key: string, options?: Record<string, string>) => string
): string {
  switch (mode) {
    case 'dateNewest':
      return t('feedSortDateNewest');
    case 'dateOldest':
      return t('feedSortDateOldest');
    case 'za':
      return t('feedSortZA');
    case 'custom':
      return t('feedSortCustom');
    case 'az':
    default:
      return t('feedSortAZ');
  }
}

function notify(message: string) {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.alert(message);
    return;
  }
  Alert.alert(message);
}

function DragRow({
  item,
  index,
  selecting,
  checked,
  onMove,
  onEdit,
  onToggle,
  onDragStart,
  onDragEnd,
}: {
  item: Feed;
  index: number;
  selecting: boolean;
  checked: boolean;
  onMove: (from: number, to: number) => void;
  onEdit: (feed: Feed) => void;
  onToggle: (id: number) => void;
  onDragStart: (index: number) => void;
  onDragEnd: () => void;
}) {
  const { colors } = useTheme();
  const startIndex = useSharedValue(index);
  const ty = useSharedValue(0);
  const dragging = useSharedValue(0);

  const gesture = Gesture.Pan()
    .enabled(!selecting)
    .activateAfterLongPress(160)
    .onStart(() => {
      startIndex.value = index;
      dragging.value = 1;
      ty.value = 0;
      runOnJS(hapticContextMenu)();
      runOnJS(onDragStart)(index);
    })
    .onUpdate((e) => {
      ty.value = e.translationY;
    })
    .onEnd((e) => {
      const delta = Math.round(e.translationY / ROW_H);
      const to = Math.max(0, startIndex.value + delta);
      ty.value = withSpring(0);
      dragging.value = 0;
      if (to !== startIndex.value) {
        runOnJS(onMove)(startIndex.value, to);
      }
    })
    .onFinalize(() => {
      ty.value = withSpring(0);
      dragging.value = 0;
      runOnJS(onDragEnd)();
    });

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: ty.value }],
    zIndex: dragging.value ? 100 : 0,
    elevation: dragging.value ? 4 : 0,
  }));

  const row = (
    <FeedListRow
      feed={item}
      showBadge={false}
      showMeta={false}
      onPress={selecting ? () => onToggle(item.id) : undefined}
      leading={
        selecting ? (
          <Pressable
            style={styles.checkBtn}
            onPress={() => onToggle(item.id)}
            hitSlop={8}
          >
            <MenuCheckbox checked={checked} />
          </Pressable>
        ) : undefined
      }
      trailing={
        <View style={styles.trailingIcons}>
          <Pressable onPress={() => onEdit(item)} hitSlop={6} style={styles.iconBtn}>
            <EditIcon />
          </Pressable>
          {selecting ? null : (
            <View style={styles.iconBtn}>
              <Ionicons name="menu" size={20} color={colors.textMuted} />
            </View>
          )}
        </View>
      }
    />
  );

  if (selecting) return row;

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={animStyle}>{row}</Animated.View>
    </GestureDetector>
  );
}

function DragCell({
  children,
  index,
  style,
  draggingIndex,
  ...rest
}: {
  children: ReactNode;
  index: number;
  style?: object;
  draggingIndex: number | null;
  [key: string]: unknown;
}) {
  const active = draggingIndex != null && index === draggingIndex;
  return (
    <View
      {...rest}
      style={[
        style,
        {
          zIndex: active ? 1000 : 0,
          elevation: active ? 8 : 0,
          position: 'relative' as const,
        },
      ]}
    >
      {children}
    </View>
  );
}

export default function ManageSourcesScreen() {
  const db = useSQLiteContext();
  const { t } = useLocale();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { feedSortMode, setFeedSortMode } = usePrefs();
  const [feeds, setFeeds] = useState<Feed[]>([]);
  const [sortOpen, setSortOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [editFeed, setEditFeed] = useState<Feed | null>(null);
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const [selecting, setSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const { runDelete, modalProps: deleteModalProps } = useDeleteFeedsProgress();

  const onDragStart = useCallback((index: number) => {
    setDraggingIndex(index);
  }, []);

  const onDragEnd = useCallback(() => {
    setDraggingIndex(null);
  }, []);

  const renderCell = useCallback(
    (props: {
      children: ReactNode;
      index: number;
      style?: object;
      [key: string]: unknown;
    }) => <DragCell {...props} draggingIndex={draggingIndex} />,
    [draggingIndex]
  );

  const load = useCallback(async () => {
    setFeeds(await listFeeds(db, feedSortMode));
  }, [db, feedSortMode]);
  const { startImport, modalProps } = useOpmlImport(load);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const applySort = useCallback(
    async (mode: FeedSortMode) => {
      setSortOpen(false);
      if (mode === feedSortMode) return;
      const label = sortLabel(mode, t);
      const ok = await confirmAction({
        title: t('confirmFeedSort'),
        message: t('confirmFeedSortMessage', { label }),
        confirmLabel: t('confirm'),
        cancelLabel: t('cancel'),
      });
      if (!ok) return;
      setFeedSortMode(mode);
      setFeeds(await listFeeds(db, mode));
    },
    [db, feedSortMode, setFeedSortMode, t]
  );

  const onDelete = useCallback(
    async (feed: Feed) => {
      const ok = await confirmAction({
        title: t('deleteFeed'),
        message: t('deleteFeedConfirm', { title: feed.title }),
        confirmLabel: t('delete'),
        cancelLabel: t('cancel'),
        destructive: true,
      });
      if (!ok) return false;
      setEditFeed(null);
      await runDelete([{ id: feed.id, title: feed.title }], (id) =>
        removeFeed(db, id)
      );
      await load();
      return true;
    },
    [db, load, runDelete, t]
  );

  const exitSelection = () => {
    setSelecting(false);
    setSelectedIds([]);
  };

  const toggleSelected = (id: number) => {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id]
    );
  };

  const onBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    const ok = await confirmAction({
      title: t('deleteFeed'),
      message: t('deleteFeedsConfirm', { count: selectedIds.length }),
      confirmLabel: t('delete'),
      cancelLabel: t('cancel'),
      destructive: true,
    });
    if (!ok) return;
    const selectedFeeds = selectedIds
      .map((id) => feeds.find((feed) => feed.id === id))
      .filter((feed): feed is Feed => feed != null)
      .map((feed) => ({ id: feed.id, title: feed.title }));
    await runDelete(selectedFeeds, (id) => removeFeed(db, id));
    await load();
    exitSelection();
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

  const onMove = useCallback(
    (from: number, to: number) => {
      setFeeds((prev) => {
        const next = [...prev];
        const clamped = Math.min(Math.max(0, to), next.length - 1);
        if (from === clamped) return prev;
        const [row] = next.splice(from, 1);
        next.splice(clamped, 0, row);
        const ids = next.map((f) => f.id);
        void (async () => {
          if (feedSortMode !== 'custom') {
            setFeedSortMode('custom');
          }
          await reorderFeeds(db, ids);
        })();
        return next;
      });
    },
    [db, feedSortMode, setFeedSortMode]
  );

  const onImport = useCallback(async () => {
    setMenuOpen(false);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['text/xml', 'application/xml', 'application/octet-stream', '*/*'],
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.[0]) return;
      await startImport(() => readPickedDocumentText(result.assets[0]));
    } catch {
      await startImport(async () => {
        throw new Error('opml_failed');
      });
    }
  }, [startImport]);

  const onExport = useCallback(async () => {
    setMenuOpen(false);
    try {
      if (Platform.OS === 'android') {
        const folder = await pickBackupFolder();
        if (!folder) return;
        await writeOpmlToFolder(db, folder);
        notify(t('opmlExportDone'));
        return;
      }

      const xml = await exportOpml(db);
      if (Platform.OS === 'web') {
        const blob = new Blob([xml], { type: 'text/xml' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'feedr-subscriptions.opml';
        a.click();
        URL.revokeObjectURL(url);
        notify(t('opmlExportDone'));
        return;
      }

      const out = new File(Paths.cache, 'feedr-subscriptions.opml');
      if (out.exists) out.delete();
      out.create();
      await out.write(xml);
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(out.uri, {
          mimeType: 'text/xml',
          dialogTitle: t('opmlExport'),
        });
      }
      notify(t('opmlExportDone'));
    } catch {
      notify(t('opmlFailed'));
    }
  }, [db, t]);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppBar
        title={t('manageSources')}
        leftIcon="arrow-back"
        onLeftPress={onBack}
        right={
          <>
            <AppBarIconButton
              name="add"
              onPress={() => router.push('/add')}
              accessibilityLabel={t('addSubscription')}
            />
            <AppBarIconButton
              name="ellipsis-vertical"
              onPress={() => setMenuOpen(true)}
            />
          </>
        }
      />

      <Pressable
        style={[
          styles.sortBar,
          { backgroundColor: colors.section, borderBottomColor: colors.border },
        ]}
        onPress={() => setSortOpen(true)}
      >
        <Ionicons name="swap-vertical" size={18} color={colors.textSecondary} />
        <Text style={[styles.sortText, { color: colors.text }]}>
          {sortLabel(feedSortMode, t)}
        </Text>
        <Ionicons name="caret-down" size={12} color={colors.textSecondary} />
      </Pressable>

      <View style={styles.listWrap}>
        <FlatList
          data={feeds}
          keyExtractor={(item) => String(item.id)}
          removeClippedSubviews={false}
          contentContainerStyle={showFooter ? styles.listWithBar : undefined}
          CellRendererComponent={renderCell as never}
          renderItem={({ item, index }) => (
            <DragRow
              item={item}
              index={index}
              selecting={selecting}
              checked={selectedIds.includes(item.id)}
              onMove={onMove}
              onEdit={setEditFeed}
              onToggle={toggleSelected}
              onDragStart={onDragStart}
              onDragEnd={onDragEnd}
            />
          )}
        />
      </View>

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

      <FeedEditModal
        feed={editFeed}
        onClose={() => setEditFeed(null)}
        onSave={(input) => {
          if (!editFeed) return;
          void (async () => {
            const feedId = editFeed.id;
            const formatChanged = editFeed.offline_format !== input.offline_format;
            await updateFeedSettings(db, feedId, input);
            setEditFeed(null);
            await load();
            if (formatChanged) {
              void enqueueUnreadCacheForFeed(db, feedId);
            }
          })();
        }}
        onFindIcon={async () => {
          if (!editFeed) return 'failed';
          if (!editFeed.site_url) return 'missing_site';
          const ok = await findFeedIconFromSite(db, editFeed.id);
          if (ok) await load();
          return ok ? 'ok' : 'failed';
        }}
        onUnsubscribe={() => {
          if (!editFeed) return;
          void onDelete(editFeed);
        }}
      />

      <DeleteFeedsModal {...deleteModalProps} />

      <Modal
        visible={sortOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setSortOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setSortOpen(false)}>
          <Pressable
            style={[styles.modalCard, { backgroundColor: colors.surface }]}
            onPress={(e) => e.stopPropagation()}
          >
            {SORT_OPTIONS.map((mode) => (
              <Pressable
                key={mode}
                style={styles.modalRow}
                onPress={() => void applySort(mode)}
              >
                <Text
                  style={{
                    color: colors.text,
                    fontWeight: feedSortMode === mode ? '700' : '400',
                  }}
                >
                  {sortLabel(mode, t)}
                </Text>
              </Pressable>
            ))}
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={menuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuOpen(false)}
      >
        <Pressable
          style={[styles.menuBackdrop, { paddingTop: insets.top + 48 }]}
          onPress={() => setMenuOpen(false)}
        >
          <View style={[styles.menu, { backgroundColor: colors.surface }]}>
            <Pressable
              style={styles.menuRow}
              onPress={() => {
                setMenuOpen(false);
                setSelecting(true);
                setSelectedIds([]);
              }}
            >
              <Text style={[styles.menuLabel, { color: colors.text }]}>
                {t('editAll')}
              </Text>
            </Pressable>
            <Pressable style={styles.menuRow} onPress={() => void onImport()}>
              <Text style={[styles.menuLabel, { color: colors.text }]}>
                {t('opmlImport')}
              </Text>
            </Pressable>
            <Pressable style={styles.menuRow} onPress={() => void onExport()}>
              <Text style={[styles.menuLabel, { color: colors.text }]}>
                {t('opmlExport')}
              </Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>

      <OpmlImportModal {...modalProps} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  listWrap: {
    flex: 1,
    overflow: 'visible',
  },
  sortBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sortText: {
    flex: 1,
    fontSize: 15,
  },
  listWithBar: {
    paddingBottom: 72,
  },
  checkBtn: {
    width: 40,
    height: 40,
    marginLeft: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trailingIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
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
  footerActionText: {
    fontSize: 14,
    fontWeight: '700',
  },
  iconBtn: {
    width: 32,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    padding: 32,
  },
  modalCard: {
    borderRadius: 8,
    paddingVertical: 8,
  },
  modalRow: {
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  menuBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.2)',
    alignItems: 'flex-end',
    paddingRight: 8,
  },
  menu: {
    minWidth: 200,
    borderRadius: 4,
    elevation: 8,
    shadowColor: '#000',
    shadowOpacity: 0.28,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    paddingVertical: 6,
  },
  menuRow: {
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  menuLabel: {
    fontSize: 15,
  },
});
