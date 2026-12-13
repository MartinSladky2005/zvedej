import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { ClipPath, Defs, G, Path, Rect } from 'react-native-svg';
import { useFeed } from '../../hooks/useFeed';
import { todayISO } from '../../lib/date';
import { FLAG, FONTS, type Palette, radius, rounded } from '../../lib/theme';
import type { FeedItem } from '../../lib/types';
import { useSettings } from '../../providers/SettingsProvider';
import { PressScale, Skeleton, SkeletonGroup, T, type IconName } from '../ui';

const open = (url: string) => WebBrowser.openBrowserAsync(url).catch(() => {});

/** Město z adresy „Klub - ulice PSČ Město“ (na kartě stačí místo, ne celá adresa). */
function shortPlace(place: string | null | undefined) {
  if (!place) return null;
  const m = place.match(/\d{3}\s?\d{2}\s+(.+)$/);
  if (m) return m[1].trim();
  const head = place.split(' - ')[0].trim();
  // „Fakulta sportovních studií MU Brno“ → „Brno“ (město bývá na konci dlouhého názvu)
  const words = head.split(/\s+/);
  const last = words[words.length - 1];
  return words.length > 3 && /^\p{Lu}\p{Ll}+$/u.test(last) ? last : head;
}

function SectionTitle({ title, link, onLink }: { title: string; link?: string; onLink?: () => void }) {
  const { colors } = useSettings();
  return (
    <View style={styles.secTitle}>
      <T v="h2" style={{ fontSize: 21 }}>
        {title}
      </T>
      {link ? (
        <Pressable onPress={onLink} hitSlop={12} accessibilityRole="link">
          <Text style={{ color: colors.primaryText, fontFamily: FONTS.bold, fontSize: 15 }}>{link}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Závody: nejbližší jako karty do strany, mistrovství ČR zvýrazněné červeně. */
export function CompetitionsSection() {
  const { t, colors, locale } = useSettings();
  const feed = useFeed('calendar');
  const today = todayISO();
  const upcoming = useMemo(
    () =>
      feed.items
        .filter((i) => (i.endDate ?? i.date ?? '') >= today)
        .sort((a, b) => (a.date ?? '').localeCompare(b.date ?? '')),
    [feed.items, today],
  );
  // mistrovství ČR zůstává v řadě podle data, jen je zvýrazněné; když je dál, přidá se na konec
  const cards = useMemo(() => {
    const first = upcoming.slice(0, 6);
    const mcr = upcoming.find((i) => i.category === 'mcr');
    return mcr && !first.includes(mcr) ? [...first, mcr] : first;
  }, [upcoming]);

  return (
    <View>
      <SectionTitle title={t('home.comps')} link={t('home.calendarLink')} onLink={() => router.push('/calendar')} />
      {feed.loading ? (
        <SkeletonGroup>
          <View style={{ flexDirection: 'row', gap: 14, paddingBottom: 16 }}>
            <Skeleton width={160} height={122} r={radius.lg} />
            <Skeleton width={160} height={122} r={radius.lg} />
            <Skeleton width={60} height={122} r={radius.lg} />
          </View>
        </SkeletonGroup>
      ) : upcoming.length === 0 ? (
        <T muted>{t('home.noComps')}</T>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          // karty dojedou až k okraji displeje, první začíná zarovnaná s nadpisem
          style={{ marginHorizontal: -20 }}
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 2, paddingBottom: 16, gap: 12 }}
          decelerationRate="fast"
          snapToInterval={172}
          snapToAlignment="start"
        >
          {cards.map((c) => (
            <CompCard key={c.id} item={c} today={today} locale={locale} colors={colors} />
          ))}
        </ScrollView>
      )}
    </View>
  );
}

function CompCard({ item, today, locale, colors }: { item: FeedItem; today: string; locale: string; colors: Palette }) {
  const { t } = useSettings();
  const d = item.date ? new Date(`${item.date}T12:00:00`) : null;
  const live = !!item.date && item.date <= today;
  const meta = d ? new Intl.DateTimeFormat(locale, { month: 'long', weekday: 'long' }).formatToParts(d) : [];
  const month = meta.find((p) => p.type === 'month')?.value ?? '';
  const weekday = meta.find((p) => p.type === 'weekday')?.value ?? '';
  const place = shortPlace(item.place);
  const light = colors.bg === '#FFFFFF';
  const mcr = item.category === 'mcr';
  return (
    <PressScale
      onPress={() => open(item.link)}
      accessibilityLabel={item.title}
      scaleTo={0.97}
      style={[
        styles.comp,
        {
          backgroundColor: light ? '#FFFFFF' : colors.surface,
          borderColor: colors.border,
          boxShadow: light ? '0 1px 2px rgba(11,27,51,0.06), 0 8px 24px rgba(11,27,51,0.08)' : undefined,
        },
      ]}
    >
      {mcr ? <Ribbon label={t('csv.cat.mcr')} /> : null}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingRight: mcr ? 30 : 0 }}>
        <Text style={[styles.day, { color: colors.text }]}>{d ? d.getDate() : '?'}</Text>
        {live ? (
          <View style={[styles.badge, { backgroundColor: colors.accent }]}>
            <View style={styles.dot} />
            <Text style={styles.badgeText}>{t('home.today')}</Text>
          </View>
        ) : null}
      </View>
      <T v="caption" muted numberOfLines={1} style={{ marginTop: 2, fontWeight: '600' }}>
        {mcr && item.endDate && item.endDate !== item.date
          ? `${month} · ${d ? d.getDate() : ''}.–${new Date(`${item.endDate}T12:00:00`).getDate()}.`
          : `${month} · ${weekday}`}
      </T>
      <T v="h3" numberOfLines={2} style={{ marginTop: 10, minHeight: 40, fontSize: 15, lineHeight: 20 }}>
        {item.title}
      </T>
      {place ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
          <Ionicons name="location-outline" size={13} color={colors.textMuted} />
          <T v="small" muted numberOfLines={1} style={{ flex: 1 }}>
            {place}
          </T>
        </View>
      ) : null}
    </PressScale>
  );
}

/** Trikolórová stuha visící z horní hrany karty mistrovství ČR. */
function Ribbon({ label }: { label: string }) {
  const w = 22;
  const h = 34;
  const notch = 7;
  const shape = `M0 0H${w}V${h}L${w / 2} ${h - notch}L0 ${h}Z`;
  return (
    <View style={styles.ribbon} accessibilityLabel={label}>
      <Svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
        <Defs>
          <ClipPath id="rb">
            <Path d={shape} />
          </ClipPath>
        </Defs>
        <G clipPath="url(#rb)">
          <Rect x={0} y={0} width={w / 3} height={h} fill={FLAG.red} />
          <Rect x={w / 3} y={0} width={w / 3} height={h} fill="#FFFFFF" />
          <Rect x={(2 * w) / 3} y={0} width={w / 3} height={h} fill={FLAG.blue} />
        </G>
        <Path d={shape} fill="none" stroke="rgba(11,27,51,0.14)" strokeWidth={1} />
      </Svg>
    </View>
  );
}

/** Složky se vším ostatním (2 × 2). */
export function FoldersSection() {
  const { t, colors } = useSettings();
  const light = colors.bg === '#FFFFFF';
  const items: { icon: IconName; title: string; sub: string; bg: string; fg: string; go: () => void }[] = [
    { icon: 'newspaper-outline', title: t('csv.news'), sub: t('home.newsSub'), bg: light ? '#EEF3F9' : colors.surface, fg: colors.primaryText, go: () => router.push('/news') },
    { icon: 'podium-outline', title: t('csv.results'), sub: t('home.resultsSub'), bg: light ? '#EDF7F0' : colors.surface, fg: colors.successText, go: () => router.push('/results') },
  ];
  const vote = { icon: 'play-circle-outline' as IconName, title: t('tab.challenge'), sub: t('home.voteSub'), bg: light ? '#FDF0F0' : colors.surface, fg: colors.accentText };
  const tileBg = light ? 'rgba(255,255,255,0.75)' : colors.surfaceAlt;
  return (
    <View>
      <SectionTitle title={t('home.more')} />
      <View style={styles.grid}>
        {items.map((f) => (
          <PressScale key={f.title} onPress={f.go} accessibilityLabel={f.title} scaleTo={0.97} style={[styles.folder, { backgroundColor: f.bg }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <View style={[styles.folderIcon, { backgroundColor: tileBg }]}>
                <Ionicons name={f.icon} size={21} color={f.fg} />
              </View>
              <Ionicons name="arrow-forward" size={17} color={f.fg} style={{ opacity: 0.6 }} />
            </View>
            <View style={{ marginTop: 18 }}>
              <T v="h3" numberOfLines={1}>
                {f.title}
              </T>
              <T v="caption" muted numberOfLines={2} style={{ marginTop: 2 }}>
                {f.sub}
              </T>
            </View>
          </PressScale>
        ))}
      </View>
      <PressScale
        onPress={() => router.navigate('/challenge')}
        accessibilityLabel={vote.title}
        scaleTo={0.98}
        style={[styles.wide, { backgroundColor: vote.bg }]}
      >
        <View style={[styles.folderIcon, { backgroundColor: tileBg }]}>
          <Ionicons name={vote.icon} size={21} color={vote.fg} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T v="h3" numberOfLines={1}>
            {vote.title}
          </T>
          <T v="caption" muted numberOfLines={2} style={{ marginTop: 2 }}>
            {vote.sub}
          </T>
        </View>
        <Ionicons name="arrow-forward" size={17} color={vote.fg} style={{ opacity: 0.6 }} />
      </PressScale>
    </View>
  );
}

const styles = StyleSheet.create({
  secTitle: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 36, marginBottom: 14 },
  comp: { width: 160, ...rounded(radius.lg), padding: 14, borderWidth: StyleSheet.hairlineWidth },
  day: { fontFamily: FONTS.black, fontSize: 26, lineHeight: 28, letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: radius.pill, paddingHorizontal: 7, paddingVertical: 2 },
  dot: { width: 6, height: 6, borderRadius: radius.pill, backgroundColor: '#FFF' },
  badgeText: { color: '#FFF', fontFamily: FONTS.bold, fontSize: 11 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  folder: { flexBasis: '47%', flexGrow: 1, ...rounded(radius.lg), padding: 18, minHeight: 132 },
  ribbon: { position: 'absolute', top: -StyleSheet.hairlineWidth, right: 16 },
  wide: { flexDirection: 'row', alignItems: 'center', gap: 14, ...rounded(radius.lg), padding: 18, marginTop: 12 },
  folderIcon: { width: 42, height: 42, ...rounded(radius.md), alignItems: 'center', justifyContent: 'center' },
});
