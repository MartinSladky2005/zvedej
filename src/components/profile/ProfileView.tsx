import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { api, type UserStats } from '../../lib/api';
import { ageGroupLabel, formatCategory, sinclairTotal } from '../../lib/categories';
import { getClub } from '../../lib/clubs';
import { formatMonth } from '../../lib/date';
import type { ChallengeVideo, Profile } from '../../lib/types';
import { formatBodyweight, formatNumber, toDisplay } from '../../lib/units';
import { useSettings } from '../../providers/SettingsProvider';
import { BLUE, FLAG, FONTS } from '../../lib/theme';
import { ClubBadge } from '../ClubBadge';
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
  const category = [
    profile.ageGroup ? ageGroupLabel(profile.ageGroup, profile.gender, settings.lang) : null,
    profile.weightCategory ? formatCategory(profile.weightCategory) : null,
  ]
    .filter(Boolean)
    .join(' · ');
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
      <View style={{ padding: 16, gap: 18 }}>
        {/* plakát: zkosený červený pruh s modrým klínem, jméno velkými písmeny */}
        <View style={styles.poster}>
          <View style={styles.posterWedge} />
          <View style={styles.posterBody}>
            <View style={{ flex: 1, gap: 8 }}>
              <T style={styles.posterName} color="#FFF" numberOfLines={3}>
                {(profile.firstName || '—').toUpperCase()}
                {profile.lastName ? `\n${profile.lastName.toUpperCase()}` : ''}
              </T>
              {club ? (
                <Pressable onPress={() => router.push(`/club/${club.id}`)} hitSlop={6} style={styles.posterClub}>
                  <ClubBadge club={club} size={24} />
                  <T style={styles.posterMeta} color="#FFF" numberOfLines={1}>
                    {club.name.toUpperCase()}
                  </T>
                </Pressable>
              ) : null}
              {category ? (
                <T style={[styles.posterMeta, { opacity: 0.85 }]} color="#FFF" numberOfLines={1}>
                  {category.toUpperCase()}
                </T>
              ) : null}
            </View>
            <View style={styles.posterAvatar}>
              <Avatar uri={profile.avatarUrl} name={name} size={72} />
            </View>
          </View>
        </View>

        {profile.motto ? (
          <T muted style={{ fontStyle: 'italic', textAlign: 'center' }}>
            „{profile.motto}“
          </T>
        ) : null}

        {/* rekordy mezi dvěma silnými linkami */}
        <View>
          <View style={[styles.lines, { borderColor: colors.text }]}>
            <Lift label={t('pr.snatch')} value={profile.prSnatch} />
            <View style={[styles.vsep, { backgroundColor: colors.border }]} />
            <Lift label={t('pr.cj')} value={profile.prCleanJerk} />
            <View style={[styles.vsep, { backgroundColor: colors.border }]} />
            <Lift label={t('pr.total')} value={total} />
          </View>
          {sinclair !== null ? (
            <Row style={styles.sinclairRow}>
              <View style={{ gap: 2 }}>
                <T style={styles.kicker} color={colors.text}>
                  {t('pr.sinclair').toUpperCase()}
                </T>
                <T v="caption" muted>
                  {formatBodyweight(profile.bodyweight, settings.unit)}
                </T>
              </View>
              <T style={styles.sinclairValue} color={colors.accentText}>
                {formatNumber(sinclair, 1)}
              </T>
            </Row>
          ) : null}
        </View>

        {own ? (
          <Button
            kind="secondary"
            small
            title={t('pr.edit')}
            icon="create-outline"
            onPress={() => router.push('/profile-edit')}
          />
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

/** číslo rekordu – kurzíva jako na plakátu (zkosením, ať funguje i s vlastním písmem na iOS) */
function Lift({ label, value }: { label: string; value: number | null | undefined }) {
  const { settings, colors } = useSettings();
  return (
    <View style={{ flex: 1, alignItems: 'center', paddingVertical: 10, gap: 2 }}>
      <T style={styles.liftValue} color={colors.text}>
        {value ? formatNumber(toDisplay(value, settings.unit), 0) : '—'}
      </T>
      <T style={styles.kickerSmall} muted>
        {label.toUpperCase()}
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

const SKEW = '-3deg';
const ITALIC = [{ skewX: '-9deg' }] as const;

const styles = StyleSheet.create({
  poster: {
    backgroundColor: FLAG.red,
    borderRadius: 8,
    borderCurve: 'continuous',
    overflow: 'hidden',
    transform: [{ skewY: SKEW }],
    marginVertical: 8,
  },
  posterWedge: {
    position: 'absolute',
    top: -20,
    bottom: -20,
    right: -40,
    width: 150,
    backgroundColor: FLAG.blue,
    transform: [{ skewX: '-18deg' }],
  },
  posterBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 18,
    paddingLeft: 18,
    paddingRight: 16,
    transform: [{ skewY: '3deg' }],
  },
  posterName: { fontFamily: FONTS.black, fontSize: 30, lineHeight: 31, letterSpacing: -0.8 },
  posterClub: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start' },
  posterMeta: { fontFamily: FONTS.bold, fontSize: 11.5, letterSpacing: 1.6 },
  posterAvatar: { borderRadius: 40, borderWidth: 3, borderColor: '#FFF' },
  lines: { flexDirection: 'row', borderTopWidth: 3, borderBottomWidth: 3 },
  vsep: { width: StyleSheet.hairlineWidth, marginVertical: 10 },
  liftValue: {
    fontFamily: FONTS.black,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
    transform: ITALIC,
  },
  kicker: { fontFamily: FONTS.bold, fontSize: 12, letterSpacing: 2 },
  kickerSmall: { fontFamily: FONTS.bold, fontSize: 10.5, letterSpacing: 1.4 },
  sinclairRow: { justifyContent: 'space-between', alignItems: 'center', paddingTop: 12 },
  sinclairValue: {
    fontFamily: FONTS.black,
    fontSize: 40,
    lineHeight: 46,
    letterSpacing: -1.5,
    fontVariant: ['tabular-nums'],
    transform: ITALIC,
    paddingRight: 4,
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
