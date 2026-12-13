import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import React from 'react';
import { ScrollView } from 'react-native';
import { Header, IconButton, ListGroup, ListItem, Screen, T } from '../components/ui';
import { DOC_GROUPS, DOCS_ALL_URL, FORMS_ALL_URL } from '../data/documents';
import { useSettings } from '../providers/SettingsProvider';

const open = (url: string) => WebBrowser.openBrowserAsync(url).catch(() => {});

export default function DocumentsScreen() {
  const { t } = useSettings();
  return (
    <Screen>
      <Header
        left={<IconButton name="chevron-back" onPress={() => router.back()} label={t('common.back')} />}
        title={t('docs.title')}
      />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 24 }}>
        {DOC_GROUPS.map((g) => (
          <ListGroup key={g.key} title={t(`docs.${g.key}`)}>
            {g.docs.map((d) => (
              <ListItem
                key={d.url}
                icon={d.pdf ? 'document-text-outline' : g.key === 'antidoping' ? 'shield-checkmark-outline' : 'create-outline'}
                title={d.title}
                subtitle={d.sub}
                onPress={() => open(d.url)}
              />
            ))}
            {g.key === 'forms' ? (
              <ListItem icon="folder-open-outline" title={t('docs.allForms')} onPress={() => open(FORMS_ALL_URL)} />
            ) : g.key === 'rules' ? (
              <ListItem icon="folder-open-outline" title={t('docs.allRules')} onPress={() => open(DOCS_ALL_URL)} />
            ) : null}
          </ListGroup>
        ))}
        <T v="caption" muted style={{ textAlign: 'center' }}>
          {t('docs.note')}
        </T>
      </ScrollView>
    </Screen>
  );
}
