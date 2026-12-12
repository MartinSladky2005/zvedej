import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as WebBrowser from 'expo-web-browser';
import React, { useMemo, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { SNAPSHOT_AT } from '../../data/feedSnapshot';
import { useFeed, useResults } from '../../hooks/useFeed';
import { formatDate, todayISO } from '../../lib/date';
import type { EventCategory, FeedItem, ResultItem } from '../../lib/types';
import { radius, rounded } from '../../lib/theme';
import { useSettings } from '../../providers/SettingsProvider';
import { Banner, Card, Empty, Loading, Row, Segmented, T } from '../ui';

const open = (url: string) => WebBrowser.openBrowserAsync(url).catch(() => {});

function useCategoryStyle() {
  const { colors, t } = useSettings();
  return (c: EventCategory | undefined) => {
    const cat = c ?? 'other';
    return { color: colors[cat], label: t(`csv.cat.${cat}` as const) };
  };
}

function SnapshotBanner() {
  const { t, locale } = useSettings();
  return <Banner icon="information-circle-outline" text={t('csv.snapshot', { date: formatDate(SNAPSHOT_AT, locale) })} />;
}

/** Kalendář závodů: nadcházející (od nejbližšího) a pod nimi proběhlé (od nejnovějšího). */
export function CalendarSections() {
  const { t, colors, locale } = useSettings();
  const feed = useFeed('calendar');
  const today = todayISO();
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');
  const { upcoming, past } = useMemo(() => {
    const end = (i: FeedItem) => i.endDate ?? i.date ?? '';
    return {
      upcoming: feed.items.filter((i) => end(i) >= today).sort((a, b) => (a.date ?? '').localeCompare(b.date ?? '')),
      past: feed.items.filter((i) => end(i) < today).sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '')),
    };
  }, [feed.items, today]);
  const data = tab === 'upcoming' ? upcoming : past;

  return (
    <View style={{ flex: 1 }}>
      <Segmented
        style={{ marginHorizontal: 16, marginTop: 4, marginBottom: 4 }}
        value={tab}
        onChange={setTab}
        options={[
          { key: 'upcoming', label: `${t('csv.upcoming')} · ${upcoming.length}` },
          { key: 'past', label: `${t('csv.past')} · ${past.length}` },
        ]}
      />
      <FlatList
        key={tab}
        data={data}
        keyExtractor={(i) => i.id}
        contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={feed.refreshing} onRefresh={feed.refresh} tintColor={colors.primary} />}
        ListHeaderComponent={feed.stale && !feed.loading ? <View style={{ marginBottom: 12 }}><SnapshotBanner /></View> : undefined}
        ListEmptyComponent={feed.loading ? <Loading /> : <Empty icon="calendar-outline" text={t('csv.empty')} />}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        renderItem={({ item }) => <EventCard item={item} locale={locale} past={tab === 'past'} />}
        ListFooterComponent={
          data.length ? (
            <T v="caption" muted style={{ textAlign: 'center', marginTop: 16 }}>
              {t('csv.source')}
            </T>
          ) : undefined
        }
      />
    </View>
  );
}

/** Výsledkové listiny lig a mistrovství (odkazy na web svazu). */
export function ResultsList() {
  const { t, colors, locale } = useSettings();
  const results = useResults();
  return (
    <FlatList
      data={results.items}
      keyExtractor={(i) => i.id}
      contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 32 }}
      refreshControl={<RefreshControl refreshing={results.refreshing} onRefresh={results.refresh} tintColor={colors.primary} />}
      ListHeaderComponent={
        <View style={{ gap: 10 }}>
          <T v="small" muted>
            {t('csv.resultsHint')}
          </T>
          {results.stale && !results.loading && <SnapshotBanner />}
        </View>
      }
      ListEmptyComponent={results.loading ? <Loading /> : <Empty icon="trophy-outline" text={t('csv.empty')} />}
      renderItem={({ item }) => <ResultCard item={item} locale={locale} />}
    />
  );
}

export function EventCard({ item, locale, past }: { item: FeedItem; locale: string; past: boolean }) {
  const { colors, t } = useSettings();
  const catStyle = useCategoryStyle()(item.category);
  const d = item.date ? new Date(`${item.date}T12:00:00`) : null;
  const month = d ? new Intl.DateTimeFormat(locale, { month: 'short' }).format(d).replace('.', '') : '';
  return (
    <Card
      onPress={() => open(item.link)}
      style={{
        flexDirection: 'row',
        gap: 14,
        alignItems: 'center',
        borderLeftWidth: 4,
        borderLeftColor: catStyle.color,
        opacity: past ? 0.92 : 1,
      }}
    >
      <View style={[styles.dateBox, { backgroundColor: catStyle.color }]}>
        <T v="h2" color="#FFF" style={{ lineHeight: 26 }}>
          {d ? d.getDate() : '?'}
        </T>
        <T v="caption" color="rgba(255,255,255,0.92)" style={{ fontWeight: '700', textTransform: 'uppercase' }}>
          {month}
        </T>
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <T v="h3" numberOfLines={2}>
          {item.title}
        </T>
        {item.endDate && item.endDate !== item.date && (
          <T v="small" muted>
            {formatDate(item.date, locale)} – {formatDate(item.endDate, locale)}
          </T>
        )}
        {item.place && (
          <Row gap={4}>
            <Ionicons name="location-outline" size={14} color={colors.textMuted} />
            <T v="small" muted numberOfLines={1} style={{ flex: 1 }}>
              {item.place}
            </T>
          </Row>
        )}
        <Row gap={6}>
          <View style={[styles.tag, { backgroundColor: catStyle.color }]}>
            <T v="caption" color="#FFF" style={{ fontWeight: '700' }}>
              {catStyle.label}
            </T>
          </View>
          {!!item.attachments?.length && (
            <Row gap={3}>
              <Ionicons name="document-attach-outline" size={14} color={colors.primaryText} />
              <T v="caption" color={colors.primaryText}>
                {t('csv.attachments')}: {item.attachments.length}
              </T>
            </Row>
          )}
        </Row>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Card>
  );
}

export function ResultCard({ item, locale }: { item: ResultItem; locale: string }) {
  const { colors, t } = useSettings();
  const lower = item.title.toLowerCase();
  const cat: EventCategory = lower.includes('mčr') ? 'mcr' : 'liga';
  const color = colors[cat];
  return (
    <Card
      onPress={() => open(item.link)}
      style={{ flexDirection: 'row', gap: 14, alignItems: 'center', borderLeftWidth: 4, borderLeftColor: color }}
    >
      <View style={[styles.dateBox, { backgroundColor: color }]}>
        <Ionicons name="trophy" size={26} color="#FFF" />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <T v="h3" numberOfLines={2}>
          {item.title}
        </T>
        {item.updated ? (
          <T v="small" muted>
            {t('csv.updated', { date: formatDate(item.updated, locale) })}
          </T>
        ) : null}
      </View>
      <Ionicons name="open-outline" size={18} color={colors.textMuted} />
    </Card>
  );
}

export function NewsList() {
  const { t, colors, locale } = useSettings();
  const feed = useFeed('news');
  return (
    <View style={{ flex: 1 }}>
      <FlatList
        data={feed.items}
        keyExtractor={(i) => i.id}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={feed.refreshing} onRefresh={feed.refresh} tintColor={colors.primary} />}
        ListHeaderComponent={feed.stale && !feed.loading ? <SnapshotBanner /> : undefined}
        ListEmptyComponent={feed.loading ? <Loading /> : <Empty icon="newspaper-outline" text={t('csv.empty')} />}
        ListFooterComponent={
          feed.items.length > 0 ? (
            <T v="caption" muted style={{ textAlign: 'center', marginTop: 8 }}>
              {t('csv.source')}
            </T>
          ) : undefined
        }
        renderItem={({ item }) => (
          <Card onPress={() => open(item.link)} style={{ padding: 0, overflow: 'hidden', gap: 0 }}>
            {item.image && <Image
                source={{ uri: item.image }}
                style={{ width: '100%', height: 170, backgroundColor: colors.surfaceAlt }}
                contentFit="cover"
                transition={200}
              />}
            <View style={{ padding: 14, gap: 6 }}>
              <T v="caption" color={colors.primaryText} style={{ fontWeight: '700' }}>
                {formatDate(item.date, locale, { day: 'numeric', month: 'long', year: 'numeric' })}
              </T>
              <T v="h3">{item.title}</T>
              {item.excerpt && (
                <T v="small" muted numberOfLines={4}>
                  {item.excerpt}
                </T>
              )}
              <Row gap={4}>
                <T v="small" color={colors.primaryText} style={{ fontWeight: '700' }}>
                  {t('csv.readMore')}
                </T>
                <Ionicons name="arrow-forward" size={14} color={colors.primaryText} />
              </Row>
            </View>
          </Card>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  dateBox: { width: 56, height: 60, ...rounded(radius.md), alignItems: 'center', justifyContent: 'center' },
  tag: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill },
});
