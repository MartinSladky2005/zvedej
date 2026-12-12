import { router } from 'expo-router';
import React from 'react';
import { ResultsList } from '../components/csv/FeedLists';
import { Header, IconButton, Screen } from '../components/ui';
import { useSettings } from '../providers/SettingsProvider';

export default function ResultsScreen() {
  const { t } = useSettings();
  return (
    <Screen>
      <Header
        left={<IconButton name="chevron-back" onPress={() => router.back()} label={t('common.back')} />}
        title={t('csv.results')}
      />
      <ResultsList />
    </Screen>
  );
}
