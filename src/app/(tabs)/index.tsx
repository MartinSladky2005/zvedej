import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Keyboard,
  Pressable,
  ScrollView,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { TrainingHero } from '../../components/home/TrainingHero';
import { CompetitionsSection, FoldersSection } from '../../components/home/HomeSections';
import { ClubBadge } from '../../components/ClubBadge';
import { LionLogo } from '../../components/Logo';
import { SocialButtons } from '../../components/SocialButtons';
import { Avatar, IconButton, ListItem, Loading, Row, Screen, SearchBar, Segmented, T } from '../../components/ui';
import { useDebounced } from '../../hooks/useDebounced';
import { api } from '../../lib/api';
import { clubName, searchClubs } from '../../lib/clubs';
import { formatCategory } from '../../lib/categories';
import { emitTabEnter, useTabEnter } from '../../lib/tabReset';
import type { Profile } from '../../lib/types';
import { useSettings } from '../../providers/SettingsProvider';

export default function CsvScreen() {
  const { t, colors } = useSettings();
  const [q, setQ] = useState('');
  const [searching, setSearching] = useState(false);
  const scroller = useRef<ScrollViewInstance>(null);
  const closeSearch = () => {
    setQ('');
    setSearching(false);
    Keyboard.dismiss();
  };
  // po návratu do sekce Svaz: bez hledání a nahoře
  useTabEnter('index', () => {
    closeSearch();
    scroller.current?.scrollTo({ y: 0, animated: false });
  });

  return (
    <Screen wide>
      {!searching && (
        // klepnutí na lva vrátí sekci na začátek
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('tab.csv')}
          onPress={() => emitTabEnter('index')}
          style={{ alignSelf: 'center', paddingTop: 4, paddingBottom: 10 }}
        >
          <LionLogo height={56} />
        </Pressable>
      )}
      <Row style={{ paddingHorizontal: 20, paddingTop: searching ? 8 : 0, paddingBottom: 16 }} gap={8}>
        <View style={{ flex: 1 }}>
          <SearchBar value={q} onChangeText={setQ} placeholder={t('csv.searchPlaceholder')} onFocus={() => setSearching(true)} />
        </View>
        {searching ? <IconButton name="close" label={t('common.close')} onPress={closeSearch} /> : <SocialButtons />}
      </Row>

      {searching ? (
        <SearchResults q={q} />
      ) : (
        <ScrollView
          ref={scroller}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}
        >
          <TrainingHero />
          <CompetitionsSection />
          <FoldersSection />
          <T v="caption" muted style={{ textAlign: 'center', marginTop: 28 }} color={colors.textMuted}>
            {t('csv.source')}
          </T>
        </ScrollView>
      )}
    </Screen>
  );
}

function SearchResults({ q }: { q: string }) {
  const { t, colors } = useSettings();
  const dq = useDebounced(q, 300);
  const [result, setResult] = useState<{ q: string; list: Profile[] } | null>(null);
  const [counts, setCounts] = useState<Record<number, number>>({});
  const [filter, setFilter] = useState<'lifters' | 'clubs'>('lifters');

  useEffect(() => {
    api
      .clubMemberCounts()
      .then(setCounts)
      .catch(() => {});
  }, []);

  useEffect(() => {
    let alive = true;
    api
      .searchProfiles(dq)
      .then((list) => alive && setResult({ q: dq, list }))
      .catch(() => alive && setResult({ q: dq, list: [] }));
    return () => {
      alive = false;
    };
  }, [dq]);

  const clubs = searchClubs(dq);
  const people = result && result.q === dq ? result.list : null;

  return (
    <View style={{ flex: 1 }}>
      <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}>
        <Segmented
          value={filter}
          onChange={setFilter}
          options={[
            { key: 'lifters', label: `${t('csv.lifters')}${people ? ` (${people.length})` : ''}`, icon: 'person-outline' },
            { key: 'clubs', label: `${t('csv.clubs')} (${clubs.length})`, icon: 'people-outline' },
          ]}
        />
      </View>
      {filter === 'lifters' ? (
        people === null ? (
          <Loading />
        ) : (
          <FlatList
            data={people}
            keyboardShouldPersistTaps="handled"
            keyExtractor={(p) => p.id}
            contentContainerStyle={{ paddingBottom: 24 }}
            ListEmptyComponent={
              <T muted style={{ textAlign: 'center', padding: 24 }}>
                {t('csv.noResults')}
              </T>
            }
            renderItem={({ item }) => (
              <ListItem
                title={`${item.firstName} ${item.lastName}`}
                subtitle={[clubName(item.clubId), item.weightCategory ? formatCategory(item.weightCategory) : null]
                  .filter(Boolean)
                  .join(' · ')}
                onPress={() => router.push(`/user/${item.id}`)}
                right={<Avatar uri={item.avatarUrl} name={`${item.firstName} ${item.lastName}`} size={40} />}
              />
            )}
          />
        )
      ) : (
        <FlatList
          data={clubs}
          keyboardShouldPersistTaps="handled"
          keyExtractor={(c) => String(c.id)}
          contentContainerStyle={{ paddingBottom: 24 }}
          renderItem={({ item }) => (
            <ListItem
              left={<ClubBadge club={item} size={34} />}
              title={item.name}
              subtitle={`${item.city} · ${t(item.region === 'cechy' ? 'csv.region.cechy' : 'csv.region.morava')}`}
              value={counts[item.id] ? `${counts[item.id]}` : undefined}
              right={counts[item.id] ? <Ionicons name="person" size={14} color={colors.textMuted} /> : undefined}
              onPress={() => router.push(`/club/${item.id}`)}
            />
          )}
        />
      )}
    </View>
  );
}
