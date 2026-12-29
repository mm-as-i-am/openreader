import { useState } from 'react';
import { ScrollView } from 'react-native';
import { router, type Href } from 'expo-router';
import { AppBar } from '@/components/AppBar';
import { RemoteImagesDisabledAlert } from '@/components/RemoteImagesDisabledAlert';
import { SettingsOptionPicker } from '@/components/settings/SettingsOptionPicker';
import {
  SettingsItems,
  SettingsNavRow,
  SettingsScreenBody,
  SettingsSwitchRow,
} from '@/components/settings/SettingsRows';
import { useLocale } from '@/context/LocaleContext';
import {
  usePrefs,
  type ArticleViewFormat,
  type DoubleTapAction,
  type SortOrder,
  type ViewMode,
} from '@/context/PrefsContext';
import { articleFontLabel } from '@/utils/articleFont';
import { safeBack } from '@/utils/navigation';
import { DOUBLE_TAP_OPTIONS, doubleTapLabel } from '@/utils/settingsLabels';

const VIEW_FORMAT_OPTIONS: ArticleViewFormat[] = ['feed', 'web'];
const VIEW_MODE_OPTIONS: ViewMode[] = ['list', 'grid', 'cards'];
const SORT_OPTIONS: SortOrder[] = ['oldest', 'newest'];

function viewModeLabel(mode: ViewMode, t: (key: string) => string): string {
  if (mode === 'grid') return t('viewGrid');
  if (mode === 'cards') return t('viewCards');
  return t('viewList');
}

function sortOrderLabel(order: SortOrder, t: (key: string) => string): string {
  return order === 'oldest' ? t('sortOldest') : t('sortNewest');
}

export default function SettingsReadingScreen() {
  const { t } = useLocale();
  const {
    viewMode,
    setViewMode,
    sortOrder,
    setSortOrder,
    groupByFeed,
    setGroupByFeed,
    detailedList,
    setDetailedList,
    markReadOnScroll,
    setMarkReadOnScroll,
    showImages,
    setShowImages,
    loadRemoteImages,
    articleViewFormat,
    setArticleViewFormat,
    doubleTapAction,
    setDoubleTapAction,
    voiceReading,
    setVoiceReading,
    markReadFabSide,
    markReadConfirm,
    listFont,
    listFontSizeStep,
    listLineHeightStep,
  } = usePrefs();
  const [remoteImagesAlertOpen, setRemoteImagesAlertOpen] = useState(false);
  const [tapOpen, setTapOpen] = useState(false);
  const [viewFormatOpen, setViewFormatOpen] = useState(false);
  const [viewModeOpen, setViewModeOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);

  const markReadValue =
    markReadFabSide === 'hidden'
      ? t('markReadPositionHidden')
      : [
          markReadFabSide === 'left'
            ? t('markReadPositionLeft')
            : t('markReadPositionRight'),
          markReadConfirm ? t('markReadShowConfirm') : null,
        ]
          .filter(Boolean)
          .join(' · ');

  const viewFormatLabel =
    articleViewFormat === 'web' ? t('viewFormatWeb') : t('viewFormatFeed');
  const listFontValue = `${articleFontLabel(listFont, t)} · ${listFontSizeStep} · ${listLineHeightStep}`;

  return (
    <SettingsScreenBody>
      <AppBar
        title={t('settingsReading')}
        leftIcon="arrow-back"
        onLeftPress={() => safeBack()}
      />
      <ScrollView>
        <SettingsItems>
          <SettingsNavRow
            title={t('viewMode')}
            value={viewModeLabel(viewMode, t)}
            onPress={() => setViewModeOpen(true)}
          />
          <SettingsNavRow
            title={t('sortBy')}
            value={sortOrderLabel(sortOrder, t)}
            onPress={() => setSortOpen(true)}
          />
          <SettingsSwitchRow
            title={t('groupByFeed')}
            hint={t('groupByFeedHint')}
            value={groupByFeed}
            onValueChange={setGroupByFeed}
          />
          <SettingsSwitchRow
            title={t('detailedList')}
            hint={t('detailedListHint')}
            value={detailedList}
            onValueChange={setDetailedList}
          />
          <SettingsNavRow
            title={t('listFont')}
            hint={t('listFontHint')}
            value={listFontValue}
            onPress={() => router.push('/settings/reading-list-font' as Href)}
          />
          <SettingsSwitchRow
            title={t('markReadOnScroll')}
            hint={t('markReadOnScrollHint')}
            value={markReadOnScroll}
            onValueChange={setMarkReadOnScroll}
          />
          <SettingsNavRow
            title={t('markAllReadButton')}
            hint={t('markAllReadButtonHint')}
            value={markReadValue}
            onPress={() => router.push('/settings/reading-mark-read' as Href)}
          />
          <SettingsSwitchRow
            title={t('loadShowImagesDefault')}
            hint={t('loadShowImagesDefaultHint')}
            warning={
              loadRemoteImages ? undefined : t('remoteImagesDisabledInPrivacy')
            }
            value={showImages}
            onValueChange={(next) => {
              setShowImages(next);
              if (next && !loadRemoteImages) setRemoteImagesAlertOpen(true);
            }}
          />
          <SettingsNavRow
            title={t('viewFormat')}
            hint={t('viewFormatHint')}
            value={viewFormatLabel}
            onPress={() => setViewFormatOpen(true)}
          />
          <SettingsNavRow
            title={t('doubleTapArticle')}
            hint={t('doubleTapArticleHint')}
            value={doubleTapLabel(doubleTapAction, t)}
            onPress={() => setTapOpen(true)}
          />
          <SettingsSwitchRow
            title={t('voiceReading')}
            hint={t('voiceReadingHint')}
            value={voiceReading}
            onValueChange={setVoiceReading}
          />
        </SettingsItems>
      </ScrollView>

      <SettingsOptionPicker<ViewMode>
        visible={viewModeOpen}
        title={t('viewMode')}
        selected={viewMode}
        options={VIEW_MODE_OPTIONS.map((value) => ({
          value,
          label: viewModeLabel(value, t),
        }))}
        onSelect={setViewMode}
        onClose={() => setViewModeOpen(false)}
      />

      <SettingsOptionPicker<SortOrder>
        visible={sortOpen}
        title={t('sortBy')}
        selected={sortOrder}
        options={SORT_OPTIONS.map((value) => ({
          value,
          label: sortOrderLabel(value, t),
        }))}
        onSelect={setSortOrder}
        onClose={() => setSortOpen(false)}
      />

      <SettingsOptionPicker<ArticleViewFormat>
        visible={viewFormatOpen}
        title={t('viewFormat')}
        selected={articleViewFormat}
        options={VIEW_FORMAT_OPTIONS.map((value) => ({
          value,
          label: value === 'web' ? t('viewFormatWeb') : t('viewFormatFeed'),
        }))}
        onSelect={setArticleViewFormat}
        onClose={() => setViewFormatOpen(false)}
      />

      <SettingsOptionPicker<DoubleTapAction>
        visible={tapOpen}
        title={t('doubleTapArticle')}
        selected={doubleTapAction}
        options={DOUBLE_TAP_OPTIONS.map((value) => ({
          value,
          label: doubleTapLabel(value, t),
        }))}
        onSelect={setDoubleTapAction}
        onClose={() => setTapOpen(false)}
      />
      <RemoteImagesDisabledAlert
        visible={remoteImagesAlertOpen}
        onClose={() => setRemoteImagesAlertOpen(false)}
      />
    </SettingsScreenBody>
  );
}
