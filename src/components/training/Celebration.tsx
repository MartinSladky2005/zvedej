import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { Animated, Easing, Modal, Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBottomInset } from '../../lib/insets';
import { plural, type TKey } from '../../lib/i18n';
import { BLUE, FONTS, FLAG } from '../../lib/theme';
import { spring, useReducedMotion } from '../../lib/motion';
import { useSettings } from '../../providers/SettingsProvider';
import { Button } from '../ui';
import type { ShareRecord } from '../share/ShareCard';
import { ShareSheet } from '../share/ShareSheet';
import { exerciseName } from '../../data/exercises';
import type { WorkoutLog } from '../../lib/types';
import { formatNumber } from '../../lib/units';

const COLORS = [FLAG.red, '#FFFFFF', '#F1B100', '#4F86C9', FLAG.red, '#FFFFFF'];
const PIECES = 46;

/** Jeden kousek konfet: padá s mírným kýváním a otáčením */
function Piece({ i, width, height }: { i: number; width: number; height: number }) {
  const [p] = useState(() => new Animated.Value(0));
  const [cfg] = useState(() => ({
    x: Math.random() * width,
    drift: (Math.random() - 0.5) * 120,
    size: 7 + Math.random() * 7,
    delay: Math.random() * 500,
    dur: 1900 + Math.random() * 1400,
    spin: (Math.random() > 0.5 ? 1 : -1) * (360 + Math.random() * 540),
    round: Math.random() > 0.6,
  }));
  useEffect(() => {
    Animated.timing(p, {
      toValue: 1,
      duration: cfg.dur,
      delay: cfg.delay,
      easing: Easing.out(Easing.quad),
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [p, cfg]);
  const translateY = p.interpolate({ inputRange: [0, 1], outputRange: [-40, height * 0.95] });
  const translateX = p.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, cfg.drift, cfg.drift * 0.4] });
  const rotate = p.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${cfg.spin}deg`] });
  const opacity = p.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] });
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: cfg.x,
        top: 0,
        width: cfg.size,
        height: cfg.round ? cfg.size : cfg.size * 1.8,
        borderRadius: cfg.round ? cfg.size / 2 : 2,
        backgroundColor: COLORS[i % COLORS.length],
        opacity,
        transform: [{ translateX }, { translateY }, { rotate }],
      }}
    />
  );
}

export interface CelebrationData {
  sets: number;
  tonnage: string;
  minutes: number | null;
  streak: number;
  /** uložený trénink – pro sdílecí kartu */
  log?: WorkoutLog;
  /** nové osobní rekordy v tréninku */
  records?: ShareRecord[];
  customExercises?: { id: string; name: string }[];
}

/** Oslava po dokončení tréninku: konfety a shrnutí. */
export function Celebration({
  data,
  onClose,
  guest,
  onSaveAccount,
}: {
  data: CelebrationData | null;
  onClose: () => void;
  /** host bez účtu – nabídne uložení tréninků do účtu */
  guest?: boolean;
  onSaveAccount?: () => void;
}) {
  const bottomInset = useBottomInset();
  const { t, settings } = useSettings();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [pop] = useState(() => new Animated.Value(0));
  const [cheer] = useState(() => Math.floor(Math.random() * 4));
  const [sharing, setSharing] = useState(false);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!data) return;
    pop.setValue(0);
    spring(pop, 1, { response: 0.5, damping: 0.8 }).start();
  }, [data, pop]);
  if (!data) return null;
  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] });

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: FLAG.blue }]} />
      {/* konfety padají za obsahem – nepřekryjí text ani tlačítka; při omezeném pohybu nejsou */}
      {!reduce &&
        Array.from({ length: PIECES }, (_, i) => <Piece key={i} i={i} width={width} height={height} />)}
      <View style={[styles.wrap, { paddingTop: insets.top + 40, paddingBottom: bottomInset + 24 }]}>
        <Animated.View style={{ alignItems: 'center', gap: 10, opacity: pop, transform: [{ scale }] }}>
          <View style={styles.medal}>
            <Ionicons name="trophy" size={56} color="#F1B100" />
          </View>
          <Text style={styles.title}>{t('cel.title')}</Text>
          <Text style={styles.cheer}>{t(`cel.cheer.${cheer}` as TKey)}</Text>
        </Animated.View>

        <View style={styles.stats}>
          <Stat value={String(data.sets)} label={t('cel.sets')} />
          <Stat value={data.tonnage} label={t('tr.tonnage')} />
          {data.minutes ? <Stat value={String(data.minutes)} label={t('cel.minutes')} /> : null}
        </View>

        {data.streak > 0 && (
          <View style={styles.streak}>
            <Text style={styles.streakText}>
              {plural(settings.lang, 'week', data.streak)} {t('cel.inRow')}
            </Text>
          </View>
        )}

        {data.records?.length ? (
          <View style={styles.record}>
            <Ionicons name="trophy" size={24} color="#F1B100" />
            <View style={{ flex: 1 }}>
              <Text style={styles.recordTitle}>{t('share.newRecords')}</Text>
              <Text style={styles.recordText}>
                {data.records
                  .map(
                    (r) =>
                      `${exerciseName(r.exerciseId, settings.lang, data.customExercises, r.customName)} ${formatNumber(r.kg, Number.isInteger(r.kg) ? 0 : 1)} kg`,
                  )
                  .join(' · ')}
              </Text>
            </View>
          </View>
        ) : null}

        <View style={{ flex: 1 }} />
        {guest && onSaveAccount ? (
          <View style={styles.guest}>
            <Ionicons name="cloud-upload-outline" size={26} color="#FFF" />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.guestTitle}>{t('guest.saveTitle')}</Text>
              <Text style={styles.guestText}>{t('guest.saveText')}</Text>
            </View>
          </View>
        ) : null}
        {guest && onSaveAccount ? (
          <Button
            title={t('guest.createAccount')}
            icon="person-add-outline"
            kind="secondary"
            onPress={onSaveAccount}
            style={{ alignSelf: 'stretch', minHeight: 56, borderRadius: 16, borderCurve: 'continuous', backgroundColor: '#FFFFFF' }}
          />
        ) : null}
        {data.log ? (
          <Button
            title={t('share.title')}
            icon="share-outline"
            kind="secondary"
            onPress={() => setSharing(true)}
            style={{ alignSelf: 'stretch', minHeight: 56, borderRadius: 16, borderCurve: 'continuous', backgroundColor: '#FFFFFF' }}
            textColor={BLUE[600]}
          />
        ) : null}
        <Button
          title={t('cel.continue')}
          onPress={onClose}
          style={{ alignSelf: 'stretch', minHeight: 56, borderRadius: 16, borderCurve: 'continuous', backgroundColor: FLAG.red }}
        />
      </View>
      {data.log ? (
        <ShareSheet
          visible={sharing}
          onClose={() => setSharing(false)}
          log={data.log}
          records={data.records ?? []}
          streak={data.streak}
          customExercises={data.customExercises}
        />
      ) : null}
    </Modal>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ alignItems: 'center', flex: 1 }}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', paddingHorizontal: 24, gap: 22, width: '100%', maxWidth: 520, alignSelf: 'center' },
  medal: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 2,
    borderColor: '#F1B100',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { color: '#FFF', fontSize: 34, fontFamily: FONTS.black, textAlign: 'center' },
  cheer: { color: 'rgba(255,255,255,0.85)', fontSize: 17, fontWeight: '500', textAlign: 'center' },
  stats: {
    flexDirection: 'row',
    alignSelf: 'stretch',
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 20, borderCurve: 'continuous',
    paddingVertical: 16,
  },
  statValue: { color: '#FFF', fontSize: 26, fontFamily: FONTS.black },
  statLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 13, fontWeight: '500' },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  streakText: { color: '#FFF', fontSize: 18, fontFamily: FONTS.bold },
  guest: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    alignSelf: 'stretch',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 16, borderCurve: 'continuous',
    padding: 14,
  },
  record: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    alignSelf: 'stretch',
    backgroundColor: 'rgba(241,177,0,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(241,177,0,0.5)',
    borderRadius: 16, borderCurve: 'continuous',
    padding: 14,
  },
  recordTitle: { color: '#F1B100', fontSize: 16, fontFamily: FONTS.black },
  recordText: { color: '#FFF', fontSize: 14, fontFamily: FONTS.semi },
  guestTitle: { color: '#FFF', fontSize: 16, fontFamily: FONTS.bold },
  guestText: { color: 'rgba(255,255,255,0.85)', fontSize: 13 },
});
