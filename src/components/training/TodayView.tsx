import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { exerciseName } from '../../data/exercises';
import { formatDate, todayISO, weekdayMon0 } from '../../lib/date';
import { toast } from '../../lib/dialog';
import { api } from '../../lib/api';
import { plural, type TKey } from '../../lib/i18n';
import { activePlan, copyRoutine, dayForDate, dayLabel, planWeek, upcomingPlan, workoutFromDay } from '../../lib/training';
import type { AssignedPlan, MyCoach, PlanDay, TrainingPlan } from '../../lib/types';
import { ROUND_KG } from '../../lib/units';
import { useSettings } from '../../providers/SettingsProvider';
import { useTraining } from '../../providers/TrainingProvider';
import { useAuth } from '../../providers/AuthProvider';
import { WeekHero } from './WeekHero';
import { WellnessCard } from '../wellness/WellnessCard';
import { Banner, Button, Card, Chip, Row, T } from '../ui';
import { DayExercises } from './DayExercises';
import { schemeLabel } from './format';

export function TodayView() {
  const { t, colors, settings, locale } = useSettings();
  const training = useTraining();
  const { data, active } = training;
  const plan = activePlan(data);
  const upcoming = upcomingPlan(data);
  const now = new Date();
  const todayWd = weekdayMon0(now);
  const week = plan ? planWeek(plan, now) : 1;
  const todayDay = plan ? dayForDate(plan, now) : null;
  const [picked, setPicked] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const day = plan?.days.find((d) => d.id === picked) ?? todayDay;
  const { profile, session } = useAuth();
  const [invites, setInvites] = useState<MyCoach[]>([]);
  const [newPlans, setNewPlans] = useState<AssignedPlan[]>([]);
  const sync = training.syncCoachPlans;
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      sync();
      api
        .myCoaches()
        .then((l) => alive && setInvites(l.filter((c) => c.status === 'pending')))
        .catch(() => {});
      api
        .myAssignedPlans()
        .then((l) => alive && setNewPlans(l.filter((a) => !a.seenAt)))
        .catch(() => {});
      return () => {
        alive = false;
      };
    }, [sync]),
  );
  const seeNewPlans = () => {
    setNewPlans([]);
    api.markAssignedPlansSeen().catch(() => {});
  };
  const wdName = (w: number) => t(`tr.weekdayFull.${w}` as TKey);
  const label = (d: PlanDay) => dayLabel(d, wdName, todayWd);

  const start = (p: TrainingPlan | null, d: PlanDay | null) => {
    if (active) return router.push('/workout');
    training.startWorkout({
      date: todayISO(),
      planId: p?.id ?? null,
      dayId: d?.id ?? null,
      title: d ? label(d) : t('tr.freeWorkout'),
      exercises: p && d ? workoutFromDay(d, p, data, ROUND_KG, now) : [],
      warmup: d?.warmup ? { name: d.warmup.name, items: copyRoutine(d.warmup).items, done: [] } : null,
    });
    router.push('/workout');
  };

  const dateText = formatDate(todayISO(), locale, { weekday: 'long', day: 'numeric', month: 'long' });
  const isToday = !!todayDay && day?.id === todayDay.id;

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}>
      {/* 1) rozpracovaný trénink má vždy přednost */}
      {active && (
        <Card onPress={() => router.push('/workout')} style={{ backgroundColor: colors.accent, borderColor: colors.accent }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <T v="label" color="rgba(255,255,255,0.85)">
                {t('tr.continue')}
              </T>
              <T v="h3" color="#FFF">
                {active.title}
              </T>
            </View>
            <Ionicons name="play-circle" size={44} color="#FFF" />
          </Row>
        </Card>
      )}

      {/* 2) hlavní akce: bez plánu → vytvořit plán, s plánem → dnešní trénink */}
      {!plan ? (
        <Card style={{ borderRadius: 22, borderCurve: 'continuous', padding: 18, gap: 12, borderWidth: 1.5, borderColor: colors.primary }}>
          <Row gap={12}>
            <View
              style={{
                width: 48,
                height: 48,
                borderRadius: 24,
                backgroundColor: colors.primarySoft,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name="barbell" size={24} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <T v="h2" style={{ fontSize: 20 }}>
                {t('tr.noActivePlan')}
              </T>
              <T v="small" muted>
                {t('tr.noPlanShort')}
              </T>
            </View>
          </Row>
          <Button
            icon="add"
            title={t('tr.createPlan')}
            onPress={() => router.push('/plan/new')}
            style={{ minHeight: 54, borderRadius: 16, borderCurve: 'continuous' }}
          />
          <Button
            kind="secondary"
            icon="library-outline"
            title={t('tr.pickReadyPlan')}
            onPress={() => router.push('/plan-library')}
          />
          {upcoming && (
            <Banner
              icon="calendar-outline"
              text={`${upcoming.name} – ${t('tr.since', { date: formatDate(upcoming.startDate, locale) })}`}
            />
          )}
          <View style={{ height: 1, backgroundColor: colors.border }} />
          <T v="caption" muted style={{ textAlign: 'center' }}>
            {t('tr.orWithoutPlan')}
          </T>
          <Row gap={8}>
            <Button
              kind="ghost"
              small
              icon="flash-outline"
              title={t('tr.freeWorkout')}
              onPress={() => start(null, null)}
              style={{ flex: 1 }}
            />
            <Button
              kind="ghost"
              small
              icon="create-outline"
              title={t('ql.short')}
              onPress={() => router.push('/quick-log')}
              style={{ flex: 1 }}
            />
          </Row>
        </Card>
      ) : (
        <Card
          style={{ borderRadius: 22, borderCurve: 'continuous', padding: 18, gap: 10, borderWidth: 1.5, borderColor: day ? colors.accent : colors.primary }}
        >
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <T v="label" color={day ? colors.accent : colors.primary}>
                {isToday || !day ? t('tr.todayTitle') : t('tr.otherDay')}
              </T>
              <T v="small" muted>
                {dateText.charAt(0).toUpperCase() + dateText.slice(1)}
              </T>
            </View>
            {day && !plan.fromCoach && (
              <Chip
                icon={editing ? 'checkmark' : 'create-outline'}
                label={editing ? t('tr.editDone') : t('common.edit')}
                on={editing}
                onPress={() => {
                  if (editing) toast(t('tr.savedToPlan'));
                  setEditing(!editing);
                }}
              />
            )}
          </Row>

          {day ? (
            <>
              <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
                <T v="h1" style={{ flex: 1, fontSize: 26 }}>
                  {label(day)}
                </T>
                <T v="small" muted style={{ marginBottom: 4 }}>
                  {plural(settings.lang, 'exercise', day.exercises.length)}
                </T>
              </Row>
              {editing ? (
                <DayExercises
                  plan={plan}
                  day={day}
                  onChange={(fn) => training.savePlan({ ...plan, days: plan.days.map((d) => (d.id === day.id ? fn(d) : d)) })}
                />
              ) : (
                <View>
                  {day.exercises.length === 0 && <T muted>{t('tr.noExercises')}</T>}
                  {day.exercises.map((e, i) => (
                    <Row
                      key={e.id}
                      gap={10}
                      style={{
                        paddingVertical: 9,
                        alignItems: 'flex-start',
                        borderTopWidth: i ? 1 : 0,
                        borderTopColor: colors.border,
                      }}
                    >
                      <T style={{ flex: 1, fontWeight: '700', fontSize: 16 }}>
                        {exerciseName(e.exerciseId, settings.lang, data.customExercises, e.customName)}
                      </T>
                      <View style={{ alignItems: 'flex-end', maxWidth: '55%' }}>
                        {e.schemes.map((sc) => (
                          <T key={sc.id} v="small" muted style={{ textAlign: 'right' }}>
                            {schemeLabel(sc, data, plan, week, settings.unit, ROUND_KG)}
                          </T>
                        ))}
                      </View>
                    </Row>
                  ))}
                </View>
              )}
              <Button
                icon="play"
                title={active ? t('tr.continue') : t('tr.start')}
                onPress={() => start(plan, day)}
                style={{ minHeight: 56, borderRadius: 16, borderCurve: 'continuous', backgroundColor: colors.accent }}
              />
            </>
          ) : (
            <View style={{ gap: 6, paddingVertical: 4 }}>
              <T v="h2" style={{ fontSize: 22 }}>
                {t('tr.restTitle')}
              </T>
              <T muted>{t('tr.restHint')}</T>
            </View>
          )}

          {plan.days.length > 1 || !day ? (
            <View style={{ gap: 6, marginTop: 2 }}>
              <T v="caption" muted>
                {t('tr.pickDay')}
              </T>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {plan.days.map((d) => (
                  <Chip
                    key={d.id}
                    label={
                      d.nameAuto
                        ? label(d)
                        : `${d.weekdays.map((w) => t(`tr.weekday.${w}` as TKey)).join('/')}${d.weekdays.length ? ' · ' : ''}${label(d)}`
                    }
                    on={day?.id === d.id}
                    onPress={() => {
                      setPicked(d.id);
                      setEditing(false);
                    }}
                  />
                ))}
              </ScrollView>
            </View>
          ) : null}
        </Card>
      )}

      {/* 3) upozornění (souhlas rodičů, trenér, účet) – jen když nějaké jsou */}
      {profile?.needsParentConsent && (
        <Notice
          icon="people"
          color={colors.primary}
          title={t('parent.banner')}
          sub={t('parent.bannerSub')}
          onPress={() => router.push('/parent-request')}
        />
      )}
      {session?.needsPassword && (
        <Notice
          icon="lock-closed"
          color={colors.primary}
          title={t('guest.finishAccount')}
          sub={t('guest.setPasswordHint')}
          onPress={() => router.push('/set-password')}
        />
      )}
      {session?.isAnonymous && data.logs.length > 0 && (
        <Notice
          icon="cloud-upload-outline"
          color={colors.primary}
          title={t('guest.saveTitle')}
          sub={t('guest.saveShort')}
          onPress={() => router.push('/account')}
        />
      )}
      {invites.map((c) => (
        <Notice
          key={c.profile.id}
          icon="people"
          color={colors.accent}
          title={t('coach.inviteBanner', { name: `${c.profile.firstName} ${c.profile.lastName}`.trim() })}
          sub={t('coach.inviteBannerSub')}
          onPress={() => router.push('/coaches')}
        />
      ))}
      {newPlans.length > 0 && (
        <Card style={{ gap: 10, backgroundColor: colors.success, borderColor: colors.success }}>
          <Row gap={10}>
            <Ionicons name="paper-plane" size={22} color="#FFF" />
            <View style={{ flex: 1 }}>
              <T style={{ fontWeight: '800' }} color="#FFF">
                {t('coach.newPlanBanner', { name: newPlans[0].coachName })}
              </T>
              <T v="small" color="rgba(255,255,255,0.9)">
                {newPlans.map((a) => a.plan.name).join(', ')}
              </T>
            </View>
          </Row>
          <Button
            small
            kind="secondary"
            title={t('coach.gotIt')}
            onPress={seeNewPlans}
            style={{ alignSelf: 'flex-start', backgroundColor: '#FFF' }}
          />
        </Card>
      )}

      {/* 4) aktivní plán – kompaktně */}
      {plan && (
        <Card onPress={() => router.push(`/plan/${plan.id}`)} style={{ gap: 8 }}>
          <Row gap={10}>
            <Ionicons name="calendar" size={20} color={colors.success} />
            <View style={{ flex: 1 }}>
              <T v="caption" color={colors.successText} style={{ fontWeight: '800' }}>
                {plan.fromCoach ? t('coach.planFrom', { name: plan.fromCoach.coachName }) : t('tr.activePlan')}
              </T>
              <T style={{ fontWeight: '800', fontSize: 16 }} numberOfLines={1}>
                {plan.name}
              </T>
            </View>
            <T v="small" muted>
              {plan.weeks ? t('tr.weekOfTotal', { n: week, total: plan.weeks }) : t('tr.weekOf', { n: week })}
            </T>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Row>
          {plan.weeks ? (
            <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.primarySoft, overflow: 'hidden' }}>
              <View
                style={{ width: `${Math.min(100, (week / plan.weeks) * 100)}%`, height: 6, backgroundColor: colors.success }}
              />
            </View>
          ) : null}
          {upcoming && (
            <T v="caption" muted>
              {t('tr.thenPlan')}: {upcoming.name} – {t('tr.since', { date: formatDate(upcoming.startDate, locale) })}
            </T>
          )}
        </Card>
      )}

      {/* 5) přehled týdne a regenerace */}
      <SectionHead icon="stats-chart" color={colors.primary} title={t('tr.thisWeek')} />
      <WeekHero data={data} plan={plan} />
      <WellnessCard />

      {/* 6) jiné možnosti (s plánem; bez plánu jsou v hlavní kartě) */}
      {plan && (
        <>
          <SectionHead icon="ellipsis-horizontal-circle" color={colors.primary} title={t('tr.otherOptions')} />
          <Row gap={8}>
            <Button
              kind="secondary"
              icon="flash-outline"
              title={t('tr.freeWorkout')}
              onPress={() => start(null, null)}
              style={{ flex: 1 }}
            />
            <Button
              kind="secondary"
              icon="create-outline"
              title={t('ql.short')}
              onPress={() => router.push('/quick-log')}
              style={{ flex: 1 }}
            />
          </Row>
        </>
      )}
    </ScrollView>
  );
}

/** Jednořádkové upozornění s ikonou a šipkou. */
function Notice({
  icon,
  color,
  title,
  sub,
  onPress,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  color: string;
  title: string;
  sub: string;
  onPress: () => void;
}) {
  const { colors } = useSettings();
  return (
    <Card onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderColor: color, borderWidth: 1.5 }}>
      <Ionicons name={icon} size={22} color={color} />
      <View style={{ flex: 1 }}>
        <T style={{ fontWeight: '800' }}>{title}</T>
        <T v="caption" muted>
          {sub}
        </T>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Card>
  );
}

/** Nadpis oddílu: barevná ikona v kroužku, název a volitelný podtitul */
function SectionHead({
  icon,
  color,
  title,
  sub,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  color: string;
  title: string;
  sub?: string;
}) {
  return (
    <Row gap={10} style={{ marginTop: 6 }}>
      <View
        style={{
          width: 34,
          height: 34,
          borderRadius: 17,
          backgroundColor: color,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons name={icon} size={18} color="#FFF" />
      </View>
      <View style={{ flex: 1 }}>
        <T v="h2" style={{ fontSize: 20 }}>
          {title}
        </T>
        {sub ? (
          <T v="small" muted>
            {sub.charAt(0).toUpperCase() + sub.slice(1)}
          </T>
        ) : null}
      </View>
    </Row>
  );
}
