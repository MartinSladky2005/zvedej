import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { api, type UserStats } from '../../lib/api';
import { ageGroupLabel, formatCategory, sinclairCoefficient, sinclairTotal } from '../../lib/categories';
import { getClub } from '../../lib/clubs';
import { formatMonth } from '../../lib/date';
import type { ChallengeVideo, Profile } from '../../lib/types';
import { formatBodyweight, formatNumber, toDisplay } from '../../lib/units';
import { useSettings } from '../../providers/SettingsProvider';
import { BLUE } from '../../lib/theme';
import { Avatar, Banner, Button, Empty, Row, T } from '../ui';
import { SocialActions } from './SocialActions';

export function ProfileView({ profile, own, onRefresh }: { profile: Profile; own: boolean; onRefresh?: () => Promise<void> }) {
  const { t, colors, settings, locale } = useSettings();
  const { width } = useWindowDimensions();
  const [stats, setStats] = useState<UserStats>({ videos: 0, likes: 0, wins: 0 });
  const [videos, setVideos] = useState<ChallengeVideo[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const club = getClub(profile.clubId);
  const name = `${profile.firstName} ${profile.lastName}`.trim();
  const total = profile.prSnatch && profile.prCleanJerk ? profile.prSnatch + profile.prCleanJerk : null;
  const sinclair =
    total && profile.gender && profile.bodyweight ? sinclairTotal(profile.gender, profile.bodyweight, Math.round(total)) : null;
  const tile = Math.floor((width - 4) / 3);
  const kg = (v: number | null | undefined) => (v ? formatNumber(toDisplay(v, settings.unit), 0) : '—');
  const category = [
    profile.ageGroup ? ageGroupLabel(profile.ageGroup, profile.gender, settings.lang) : null,
    profile.weightCategory ? formatCategory(profile.weightCategory) : null,
  ]
    .filter(Boolean)
    .join(' · ');
  // počet přátel jen u vlastního profilu (tlačítko Přátelé)
  const [friends, setFriends] = useState<number | null>(null);
  useEffect(() => {
    if (!own) return;
    let alive = true;
    api
      .friendsOverview()
      .then((o) => alive && setFriends(o.friends.length))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [own]);
  const incomplete = own && (!profile.clubId || !profile.weightCategory || !profile.prSnatch);

  const load = useCallback(async () => {
    const [s, v] = await Promise.all([
      api.userStats(profile.id).catch(() => null),
      api.listUserVideos(profile.id).catch(() => []),
    ]);
    if (s) setStats(s);
    setVideos(v);
  }, [profile.id]);

  useEffect(() => {
    let alive = true;
    Promise.all([api.userStats(profile.id).catch(() => null), api.listUserVideos(profile.id).catch(() => [])]).then(([s, v]) => {
      if (!alive) return;
      if (s) setStats(s);
      setVideos(v);
    });
    return () => {
      alive = false;
    };
  }, [profile.id]);

  return (
    <ScrollView
      contentContainerStyle={{ paddingBottom: 40 }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          tintColor={colors.primary}
          onRefresh={async () => {
            setRefreshing(true);
            await Promise.all([load(), onRefresh?.()]);
            setRefreshing(false);
          }}
        />
      }
    >
      <View style={{ paddingHorizontal: 16, paddingTop: 18, paddingBottom: 16, gap: 16 }}>
        {/* kdo jsem */}
        <Row gap={14} style={{ alignItems: 'center' }}>
          <Avatar uri={profile.avatarUrl} name={name} size={76} ring />
          <View style={{ flex: 1, gap: 3 }}>
            <T v="h2" numberOfLines={2}>
              {name || '—'}
            </T>
            {club ? (
              <Pressable onPress={() => router.push(`/club/${club.id}`)} hitSlop={6}>
                <T v="small" color={colors.primaryText} style={{ fontWeight: '700' }} numberOfLines={1}>
                  {club.name}
                </T>
              </Pressable>
            ) : null}
            {category ? (
              <T v="small" muted style={{ fontWeight: '600' }} numberOfLines={1}>
                {category}
              </T>
            ) : null}
          </View>
        </Row>
        {profile.motto ? (
          <T muted style={{ fontStyle: 'italic', marginTop: -4 }}>
            „{profile.motto}“
          </T>
        ) : null}

        {/* rekordy + Sinclair jako jeden celek */}
        <View style={{ gap: 8 }}>
          <View style={[styles.records, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Record label={t('pr.snatch')} value={kg(profile.prSnatch)} unit={settings.unit} />
            <View style={[styles.sep, { backgroundColor: colors.border }]} />
            <Record label={t('pr.cj')} value={kg(profile.prCleanJerk)} unit={settings.unit} />
            <View style={[styles.sep, { backgroundColor: colors.border }]} />
            <Record label={t('pr.total')} value={kg(total)} unit={settings.unit} strong />
          </View>

          {sinclair !== null ? (
            <View style={[styles.sinclair, { backgroundColor: INK }]}>
              <View style={{ gap: 2 }}>
                <T v="label" color="rgba(255,255,255,0.7)">
                  {t('pr.sinclair')}
                </T>
                <T style={styles.sinclairValue} color="#FFF">
                  {formatNumber(sinclair, 1)}
                </T>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <Meta label={t('pr.sinclairCoef')} value={formatNumber(sinclairCoefficient(profile.gender!, profile.bodyweight!), 3)} />
                <Meta label={t('pr.bodyweightShort')} value={formatBodyweight(profile.bodyweight, settings.unit)} />
              </View>
            </View>
          ) : own && total ? (
            <Pressable
              onPress={() => router.push('/profile-edit')}
              style={[styles.sinclairEmpty, { borderColor: colors.border }]}
            >
              <T v="label" muted style={{ flex: 1 }}>
                {t('pr.sinclair')}
              </T>
              <T v="small" color={colors.primaryText} style={{ fontWeight: '700' }}>
                {t('pr.sinclairMissing')}
              </T>
              <Ionicons name="chevron-forward" size={16} color={colors.primaryText} />
            </Pressable>
          ) : null}
        </View>

        {own ? (
          <Row gap={8}>
            <Button
              kind="secondary"
              small
              title={t('pr.edit')}
              icon="create-outline"
              style={{ flex: 1 }}
              onPress={() => router.push('/profile-edit')}
            />
            <Button
              kind="secondary"
              small
              title={friends !== null ? `${t('soc.friends')} · ${friends}` : t('soc.friends')}
              icon="people-outline"
              style={{ flex: 1 }}
              onPress={() => router.push('/friends')}
            />
          </Row>
        ) : (
          <SocialActions userId={profile.id} />
        )}
        {incomplete && <Banner text={t('pr.completeProfile')} />}
      </View>

      <Row style={[styles.gridHeader, { borderColor: colors.border }]}>
        <T v="label">{own ? t('pr.myVideos') : t('pr.videos')}</T>
        <Row gap={12}>
          <Count icon="videocam-outline" n={stats.videos} label={t('pr.videos')} />
          <Count icon="heart-outline" n={stats.likes} label={t('pr.likes')} />
          {stats.wins > 0 && <Count icon="trophy-outline" n={stats.wins} label={t('pr.wins')} />}
        </Row>
      </Row>
      {videos.length === 0 ? (
        <Empty icon="videocam-outline" text={t('pr.noVideos')} />
      ) : (
        <View style={styles.grid}>
          {videos.map((v, i) => (
            <Pressable
              key={v.id}
              style={{ width: tile, height: tile * 1.5, backgroundColor: BLUE[900] }}
              onPress={() => router.push({ pathname: '/videos', params: { user: profile.id, index: String(i) } })}
            >
              {v.thumbnailUrl ? (
                <Image source={{ uri: v.thumbnailUrl }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
              ) : (
                <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
                  <Ionicons name="play" size={28} color="rgba(255,255,255,0.6)" />
                </View>
              )}
              <View style={styles.tileMeta}>
                <Row gap={3}>
                  <Ionicons name="heart" size={12} color="#FFF" />
                  <T v="caption" color="#FFF" style={{ fontWeight: '700' }}>
                    {v.likesCount}
                  </T>
                </Row>
                <T v="caption" color="#FFF" numberOfLines={1}>
                  {formatMonth(v.month, locale)}
                </T>
              </View>
            </Pressable>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

/** tmavě modrá závodní karta (stejná ve světlém i tmavém režimu) */
const INK = '#0A3666';

function Record({ label, value, unit, strong }: { label: string; value: string; unit: string; strong?: boolean }) {
  const { colors } = useSettings();
  return (
    <View style={{ flex: 1, alignItems: 'center', paddingVertical: 12, gap: 2 }}>
      <T v="caption" muted style={{ fontWeight: '700' }}>
        {label}
      </T>
      <T style={styles.recordValue} color={strong ? colors.primaryText : colors.text}>
        {value}
        {value !== '—' ? <T v="small" muted style={{ fontWeight: '700' }}>{` ${unit}`}</T> : null}
      </T>
    </View>
  );
}

function Count({ icon, n, label }: { icon: 'videocam-outline' | 'heart-outline' | 'trophy-outline'; n: number; label: string }) {
  const { colors } = useSettings();
  return (
    <View accessible accessibilityLabel={`${label}: ${n}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <Ionicons name={icon} size={15} color={colors.textMuted} />
      <T v="small" muted style={{ fontWeight: '700', fontVariant: ['tabular-nums'] }}>
        {n}
      </T>
    </View>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <T v="caption" color="rgba(255,255,255,0.6)" style={{ fontWeight: '600' }}>
      {label}{' '}
      <T v="caption" color="#FFF" style={{ fontWeight: '800' }}>
        {value}
      </T>
    </T>
  );
}

const styles = StyleSheet.create({
  records: {
    flexDirection: 'row',
    alignItems: 'stretch',
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
  },
  sep: { width: StyleSheet.hairlineWidth, marginVertical: 12 },
  recordValue: { fontSize: 24, lineHeight: 29, fontWeight: '800', letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  sinclair: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 16,
    borderCurve: 'continuous',
  },
  sinclairValue: { fontSize: 34, lineHeight: 38, fontWeight: '800', letterSpacing: -1, fontVariant: ['tabular-nums'] },
  sinclairEmpty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  gridHeader: {
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 2 },
  tileMeta: { position: 'absolute', left: 6, right: 6, bottom: 6, gap: 1 },
});
