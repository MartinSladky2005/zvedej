import { router } from 'expo-router';
import React from 'react';
import { NewsList } from '../components/csv/FeedLists';
import { Header, IconButton, Screen } from '../components/ui';
import { useSettings } from '../providers/SettingsProvider';

export default function NewsScreen() {
  const { t } = useSettings();
  return (
    <Screen>
      <Header
        left={<IconButton name="chevron-back" onPress={() => router.back()} label={t('common.back')} />}
        title={t('csv.news')}
      />
      <NewsList />
    </Screen>
  );
}
