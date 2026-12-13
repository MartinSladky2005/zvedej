import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { exerciseName } from '../../data/exercises';
import { formatDate, todayISO, weekdayMon0 } from '../../lib/date';
import { plural, type TKey } from '../../lib/i18n';
import { FLAG, FONTS, radius, rounded } from '../../lib/theme';
import { activePlan, copyRoutine, dayForDate, dayLabel, planWeek, weekStreak, workoutFromDay } from '../../lib/training';
import type { PlanDay, TrainingPlan } from '../../lib/types';
import { formatWeight, ROUND_KG } from '../../lib/units';
import { useSettings } from '../../providers/SettingsProvider';
import { useTraining } from '../../providers/TrainingProvider';
import { Button } from '../ui';

/** Nejbližší další tréninkový den v plánu (zítra a dál). */
function nextDay(plan: TrainingPlan, now: Date) {
  const wd = weekdayMon0(now);
  for (let i = 1; i <= 7; i++) {
    const w = (wd + i) % 7;
    const d = plan.days.find((x) => x.weekdays.includes(w));
    if (d) return { day: d, weekday: w };
  }
  return null;
}

/**
 * Modrá karta nahoře na úvodní stránce: co mě dnes čeká a tlačítko pro start.
 * Stavy: rozpracovaný trénink / dnešní trénink / volno / bez plánu.
 */
export function TrainingHero() {
  const { t, settings, locale } = useSettings();
  const training = useTraining();
  const { data, active } = training;
  const now = new Date();
  const plan = activePlan(data);
  const day = plan ? dayForDate(plan, now) : null;
  const wdName = (w: number) => t(`tr.weekdayFull.${w}` as TKey);
  const streak = weekStreak(data);
  const date = formatDate(todayISO(), locale, { weekday: 'long', day: 'numeric', month: 'long' });

  const start = (p: TrainingPlan, d: PlanDay) => {
    if (active) return router.push('/workout');
    training.startWorkout({
      date: todayISO(),
      planId: p.id,
      dayId: d.id,
      title: dayLabel(d, wdName, weekdayMon0(now)),
      exercises: workoutFromDay(d, p, data, ROUND_KG, now),
      warmup: d.warmup ? { name: d.warmup.name, items: copyRoutine(d.warmup).items, done: [] } : null,
    });
    router.push('/workout');
  };

  let eyebrow: string;
  let title: string;
  let body: React.ReactNode = null;
  let action: React.ReactNode;

  if (active) {
    eyebrow = t('home.activeTitle');
    title = active.title;
    action = <Button icon="play" title={t('tr.continue')} onPress={() => router.push('/workout')} style={styles.start} />;
  } else if (plan && day) {
    eyebrow = t('home.waiting');
    title = `${dayLabel(day, wdName, weekdayMon0(now))} · ${plural(settings.lang, 'exercise', day.exercises.length)}`;
    const planned = workoutFromDay(day, plan, data, ROUND_KG, now);
    body = (
      <View style={styles.chips}>
        {planned.map((e) => {
          const kgs = e.sets.map((s) => s.kg).filter((k): k is number => typeof k === 'number' && k > 0);
          const lo = kgs.length ? Math.min(...kgs) : null;
          const hi = kgs.length ? Math.max(...kgs) : null;
          const w =
            lo === null ? null : lo === hi ? formatWeight(lo, settings.unit) : `${formatWeight(lo, settings.unit, { suffix: false })}–${formatWeight(hi, settings.unit)}`;
          return (
            <View key={e.id} style={styles.chip}>
              <Text style={styles.chipText} numberOfLines={1}>
                {exerciseName(e.exerciseId, settings.lang, data.customExercises, e.customName)}
                {w ? <Text style={styles.chipMuted}>{`  ${w}`}</Text> : null}
              </Text>
            </View>
          );
        })}
      </View>
    );
    action = <Button icon="play" title={t('tr.start')} onPress={() => start(plan, day)} style={styles.start} />;
  } else if (plan) {
    const next = nextDay(plan, now);
    eyebrow = date;
    title = t('tr.restTitle');
    body = next ? <Text style={styles.sub}>{t('home.restNext', { day: dayLabel(next.day, wdName, next.weekday) })}</Text> : null;
    action = (
      <Button kind="secondary" icon="calendar-outline" title={t('home.openPlan')} onPress={() => router.push('/training')} style={styles.light} textColor={FLAG.blue} />
    );
  } else {
    eyebrow = date;
    title = t('home.startTitle');
    body = <Text style={styles.sub}>{t('home.startText')}</Text>;
    action = (
      <Button icon="add" title={t('tr.createPlan')} onPress={() => router.push('/plan/new')} style={styles.start} />
    );
  }

  const footer = plan && !active ? [plan.weeks ? t('tr.weekOfTotal', { n: planWeek(plan, now), total: plan.weeks }) : null, streak > 0 ? `${plural(settings.lang, 'week', streak)} ${t('cel.inRow')}` : null].filter(Boolean).join(' · ') : null;

  return (
    <View style={styles.card}>
      <Text style={styles.eyebrow}>{eyebrow.charAt(0).toUpperCase() + eyebrow.slice(1)}</Text>
      <Text style={styles.title} numberOfLines={2}>
        {title}
      </Text>
      {body}
      <View style={{ marginTop: 20 }}>{action}</View>
      {footer ? <Text style={styles.footer}>{footer}</Text> : null}
      {!plan && !active ? (
        // hlavní je vlastní plán, hotový z knihovny je až druhá možnost
        <Text style={styles.link} onPress={() => router.push('/plan-library')} accessibilityRole="link">
          {t('home.orPickReady')} <Ionicons name="arrow-forward" size={13} color="rgba(255,255,255,0.85)" />
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: FLAG.blue, ...rounded(radius.xl), padding: 22, paddingTop: 20 },
  eyebrow: { color: 'rgba(255,255,255,0.72)', fontSize: 14, fontWeight: '500' },
  title: { color: '#FFF', fontFamily: FONTS.black, fontSize: 30, lineHeight: 36, letterSpacing: -0.5, marginTop: 4 },
  sub: { color: 'rgba(255,255,255,0.8)', fontSize: 15, lineHeight: 21, marginTop: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  chip: { backgroundColor: 'rgba(255,255,255,0.13)', borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 7, maxWidth: '100%' },
  chipText: { color: '#FFF', fontSize: 13.5, fontWeight: '600' },
  chipMuted: { color: 'rgba(255,255,255,0.62)', fontWeight: '500' },
  start: { minHeight: 52, ...rounded(radius.md), backgroundColor: FLAG.red },
  light: { minHeight: 52, ...rounded(radius.md), backgroundColor: '#FFFFFF' },
  footer: { color: 'rgba(255,255,255,0.62)', fontSize: 12.5, textAlign: 'center', marginTop: 12 },
  link: { color: 'rgba(255,255,255,0.85)', fontSize: 14, fontWeight: '600', textAlign: 'center', marginTop: 14 },
});
