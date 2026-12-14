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
import { Avatar, Banner, Button, Empty, Row, Stat, T } from '../ui';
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
  const subtitle = [
    club?.name,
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
      <View style={{ padding: 16, gap: 12 }}>
        {/* závodní karta: kdo jsem + rekordy jako výsledková tabule + Sinclair */}
        <View style={[styles.hero, { backgroundColor: INK }]}>
          <View pointerEvents="none" style={styles.heroRing} />
          <Row gap={14}>
            <View style={styles.heroAvatar}>
              <Avatar uri={profile.avatarUrl} name={name} size={64} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <T v="h2" color="#FFF" numberOfLines={2}>
                {name || '—'}
              </T>
              {subtitle ? (
                <T v="small" color="rgba(255,255,255,0.75)" style={{ fontWeight: '700' }} numberOfLines={2}>
                  {subtitle}
                </T>
              ) : null}
            </View>
          </Row>
          {profile.motto ? (
            <T color="rgba(255,255,255,0.88)" style={{ fontStyle: 'italic', marginTop: 12 }}>
              „{profile.motto}“
            </T>
          ) : null}

          <View style={styles.score}>
            <Score label={t('pr.snatch')} value={kg(profile.prSnatch)} />
            <View style={styles.scoreSep} />
            <Score label={t('pr.cj')} value={kg(profile.prCleanJerk)} />
            <View style={styles.scoreSep} />
            <Score label={t('pr.total')} value={kg(total)} accent />
          </View>

          {/* Sinclair zvlášť a výrazně – porovnání napříč hmotnostními kategoriemi */}
          {sinclair !== null ? (
            <View style={styles.sinclair}>
              <View style={{ flex: 1 }}>
                <T style={styles.sinclairLabel} color={colors.accent}>
                  {t('pr.sinclair').toUpperCase()}
                </T>
                <T style={styles.sinclairValue} color={INK}>
                  {formatNumber(sinclair, 1)}
                </T>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 2 }}>
                <T v="caption" color={BLUE[600]} style={{ fontWeight: '700' }}>
                  {t('pr.sinclairCoef')} {formatNumber(sinclairCoefficient(profile.gender!, profile.bodyweight!), 3)}
                </T>
                <T v="caption" color={BLUE[600]} style={{ fontWeight: '700' }}>
                  {formatBodyweight(profile.bodyweight, settings.unit)}
                </T>
              </View>
            </View>
          ) : own && total ? (
            <Pressable onPress={() => router.push('/profile-edit')} style={[styles.sinclair, { opacity: 0.92 }]}>
              <View style={{ flex: 1 }}>
                <T style={styles.sinclairLabel} color={colors.accent}>
                  {t('pr.sinclair').toUpperCase()}
                </T>
                <T v="small" color={INK} style={{ fontWeight: '700' }}>
                  {t('pr.sinclairMissing')}
                </T>
              </View>
              <Ionicons name="chevron-forward" size={18} color={INK} />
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
              title={friends !== null ? `${t('soc.friends')} ${friends}` : t('soc.friends')}
              icon="people-outline"
              style={{ flex: 1 }}
              onPress={() => router.push('/friends')}
            />
          </Row>
        ) : (
          <SocialActions userId={profile.id} />
        )}
        {incomplete && <Banner text={t('pr.completeProfile')} />}

        <Row style={{ justifyContent: 'space-around' }}>
          <Stat value={stats.videos} label={t('pr.videos')} />
          <Stat value={stats.likes} label={t('pr.likes')} />
          <Stat value={stats.wins} label={t('pr.wins')} />
        </Row>
      </View>

      <Row style={[styles.gridHeader, { borderColor: colors.border }]}>
        <Ionicons name="grid-outline" size={18} color={colors.text} />
        <T v="label">{own ? t('pr.myVideos') : t('pr.videos')}</T>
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

function Score({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <View style={{ flex: accent ? 1.15 : 1, alignItems: 'center', paddingVertical: 10 }}>
      <T style={{ fontSize: 26, lineHeight: 30, fontWeight: '800', letterSpacing: -0.5, fontVariant: ['tabular-nums'] }} color={accent ? '#FFD3D4' : '#FFF'}>
        {value}
      </T>
      <T v="caption" color="rgba(255,255,255,0.72)" style={{ fontWeight: '700' }}>
        {label}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: 22, borderCurve: 'continuous', padding: 18, overflow: 'hidden' },
  heroRing: {
    position: 'absolute',
    right: -46,
    top: -46,
    width: 170,
    height: 170,
    borderRadius: 85,
    borderWidth: 24,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  heroAvatar: { borderRadius: 40, borderWidth: 3, borderColor: 'rgba(255,255,255,0.25)', padding: 1 },
  score: {
    flexDirection: 'row',
    alignItems: 'stretch',
    marginTop: 16,
    borderRadius: 14,
    borderCurve: 'continuous',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  scoreSep: { width: StyleSheet.hairlineWidth, backgroundColor: 'rgba(255,255,255,0.18)', marginVertical: 8 },
  sinclair: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderCurve: 'continuous',
    backgroundColor: '#FFFFFF',
    borderLeftWidth: 5,
    borderLeftColor: '#D7141A',
  },
  sinclairLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  sinclairValue: { fontSize: 30, lineHeight: 34, fontWeight: '800', letterSpacing: -0.8, fontVariant: ['tabular-nums'] },
  gridHeader: {
    justifyContent: 'center',
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 2 },
  tileMeta: { position: 'absolute', left: 6, right: 6, bottom: 6, gap: 1 },
});
