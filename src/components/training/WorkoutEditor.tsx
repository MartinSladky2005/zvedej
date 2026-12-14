import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { exerciseName } from '../../data/exercises';
import { uid } from '../../lib/id';
import { lastWeightFor } from '../../lib/training';
import type { LoggedExercise } from '../../lib/types';
import { formatNumber, formatWeight } from '../../lib/units';
import { adjustUndone, exerciseSuggestion, heavier, lowReadiness } from '../../lib/suggest';
import { radius, rounded } from '../../lib/theme';
import { spring, useReducedMotion } from '../../lib/motion';
import { plural } from '../../lib/i18n';
import { useSettings } from '../../providers/SettingsProvider';
import { useTraining } from '../../providers/TrainingProvider';
import { Button, Card, IconButton, Row, T } from '../ui';
import { ExercisePicker } from './ExercisePicker';
import { SetSheet } from './SchemeSheet';

export function WorkoutEditor({
  exercises,
  onChange,
  onSetDone,
  suggestDate,
  focus,
}: {
  exercises: LoggedExercise[];
  onChange: (ex: LoggedExercise[]) => void;
  onSetDone?: (loggedExId: string, setIndex: number) => void;
  /** datum rozpracovaného tréninku – zapne návrhy vah podle minulého tréninku */
  suggestDate?: string;
  /** probíhající trénink: aktuální série se zvýrazní a hotové ustoupí do pozadí */
  focus?: boolean;
}) {
  const { t, colors, settings, tap } = useSettings();
  const { data } = useTraining();
  const [edit, setEdit] = useState<{ exId: string; i: number } | null>(null);
  const [picker, setPicker] = useState(false);
  // návrhy, které uživatel použil nebo zavřel
  const [dismissed, setDismissed] = useState<Set<string>>(() => new Set());

  const patchEx = (exId: string, fn: (e: LoggedExercise) => LoggedExercise) =>
    onChange(exercises.map((e) => (e.id === exId ? fn(e) : e)));

  const editing = edit ? exercises.find((e) => e.id === edit.exId) : null;
  const editingSet = editing && edit ? editing.sets[edit.i] : null;

  // první nezapsaná série v pořadí – na ni se soustředí pozornost
  let current: { exId: string; i: number } | null = null;
  if (focus)
    for (const e of exercises) {
      const i = e.sets.findIndex((s) => !s.done);
      if (i >= 0) {
        current = { exId: e.id, i };
        break;
      }
    }

  return (
    <View style={{ gap: 12 }}>
      {exercises.map((e) => {
        const name = exerciseName(e.exerciseId, settings.lang, data.customExercises, e.customName);
        const doneCount = e.sets.filter((s) => s.done).length;
        return (
          <Card key={e.id}>
            <Row>
              <View style={{ flex: 1 }}>
                <T style={{ fontSize: 19, fontWeight: '800', lineHeight: 25 }}>{name}</T>
                <Pulse trigger={doneCount}>
                  <T v="caption" muted={doneCount < e.sets.length} color={doneCount === e.sets.length && e.sets.length ? colors.success : undefined}>
                    {doneCount}/{plural(settings.lang, 'set', e.sets.length)}
                    {e.note ? ` · ${e.note}` : ''}
                  </T>
                </Pulse>
              </View>
              {/* rychlé odškrtnutí všech nástupů cviku (např. když se zapisuje až po tréninku) */}
              {e.sets.length > 0 && doneCount < e.sets.length && (
                <IconButton
                  name="checkmark-done"
                  size={22}
                  color={colors.success}
                  label={t('ql.tickAll')}
                  onPress={() => {
                    tap('success');
                    patchEx(e.id, (x) => ({ ...x, sets: x.sets.map((st) => ({ ...st, done: true })) }));
                  }}
                />
              )}
              <IconButton
                name="trash-outline"
                size={20}
                color={colors.textMuted}
                onPress={() => onChange(exercises.filter((x) => x.id !== e.id))}
              />
            </Row>
            {suggestDate && !dismissed.has(e.id)
              ? (() => {
                  const sug = exerciseSuggestion(data, e, suggestDate);
                  // při nízké připravenosti nepřidáváme
                  if (!sug || (sug.kind === 'up' && lowReadiness(data, suggestDate) !== null)) return null;
                  const close = () => setDismissed((d) => new Set(d).add(e.id));
                  return (
                    <Row
                      gap={8}
                      style={{
                        backgroundColor: sug.kind === 'up' ? colors.primarySoft : colors.surface,
                        ...rounded(radius.md),
                        paddingVertical: 8,
                        paddingHorizontal: 10,
                      }}
                    >
                      <Ionicons
                        name={sug.kind === 'up' ? 'trending-up' : 'pause-circle-outline'}
                        size={18}
                        color={sug.kind === 'up' ? colors.success : colors.textMuted}
                      />
                      <T v="small" style={{ flex: 1 }}>
                        {sug.kind === 'up'
                          ? t('sug.up', { rpe: sug.rpe ?? '—', kg: formatWeight(sug.lastKg, settings.unit) })
                          : t('sug.hold', { kg: formatWeight(sug.lastKg, settings.unit) })}
                      </T>
                      {sug.kind === 'up' && (
                        <Button
                          small
                          title={`+${formatNumber(sug.deltaKg, 1)} kg`}
                          onPress={() => {
                            tap('success');
                            patchEx(e.id, (x) => adjustUndone(x, heavier));
                            close();
                          }}
                        />
                      )}
                      <IconButton name="close" size={18} color={colors.textMuted} label={t('common.close')} onPress={close} />
                    </Row>
                  );
                })()
              : null}
            {e.sets.map((s, i) => (
              <SetRow
                key={i}
                dim={!!focus && s.done}
                current={current?.exId === e.id && current.i === i}
                ring={colors.primary}
                style={[styles.setRow, { backgroundColor: s.done ? colors.primarySoft : colors.bg, borderColor: colors.border }]}
              >
                <T v="small" muted style={{ width: 26 }}>
                  {i + 1}.
                </T>
                <Pressable style={{ flex: 1 }} onPress={() => setEdit({ exId: e.id, i })}>
                  <Row gap={6}>
                    <T v="h3" style={{ fontVariant: ['tabular-nums'] }}>
                      {s.reps} ×
                    </T>
                    <T v="h3" color={colors.primaryText} style={{ fontVariant: ['tabular-nums'] }}>
                      {formatWeight(s.kg, settings.unit)}
                    </T>
                    <Ionicons name="create-outline" size={14} color={colors.textMuted} />
                  </Row>
                </Pressable>
                <SetCheck
                  done={s.done}
                  color={colors.primary}
                  onToggle={() => {
                    tap(s.done ? 'light' : 'success');
                    patchEx(e.id, (x) => ({ ...x, sets: x.sets.map((y, j) => (j === i ? { ...y, done: !y.done } : y)) }));
                    if (!s.done) onSetDone?.(e.id, i);
                  }}
                />
              </SetRow>
            ))}
            <Button
              small
              kind="ghost"
              icon="add"
              title={t('tr.addSet')}
              onPress={() =>
                patchEx(e.id, (x) => {
                  const last = x.sets.at(-1) ?? { reps: 3, kg: lastWeightFor(data, x.exerciseId) ?? 20, done: false };
                  return { ...x, sets: [...x.sets, { ...last, done: false }] };
                })
              }
            />
          </Card>
        );
      })}
      <Button kind="secondary" icon="add" title={t('tr.addExercise')} onPress={() => setPicker(true)} />

      <ExercisePicker
        visible={picker}
        onClose={() => setPicker(false)}
        onPick={(exerciseId) =>
          onChange([
            ...exercises,
            {
              id: uid('le'),
              exerciseId,
              sets: [{ reps: 3, kg: lastWeightFor(data, exerciseId) ?? 20, done: false }],
            },
          ])
        }
      />
      <SetSheet
        visible={!!editingSet}
        title={
          editing
            ? `${exerciseName(editing.exerciseId, settings.lang, data.customExercises, editing.customName)} · ${t('tr.setN')} ${(edit?.i ?? 0) + 1}`
            : ''
        }
        reps={editingSet?.reps ?? 1}
        kg={editingSet?.kg ?? 0}
        onClose={() => setEdit(null)}
        onSave={(reps, kg) =>
          edit &&
          patchEx(edit.exId, (x) => ({
            ...x,
            // změna váhy se propíše i do dalších nezapsaných sérií
            sets: x.sets.map((y, j) =>
              j === edit.i ? { ...y, reps, kg } : j > edit.i && !y.done && y.kg === x.sets[edit.i].kg ? { ...y, kg } : y,
            ),
          }))
        }
        onDelete={() => edit && patchEx(edit.exId, (x) => ({ ...x, sets: x.sets.filter((_, j) => j !== edit.i) }))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  setRow: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    ...rounded(radius.md),
    borderWidth: StyleSheet.hairlineWidth,
    minHeight: 52,
  },
  check: { width: 36, height: 36, borderRadius: 18, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', top: 0, left: 0, width: 36, height: 36, borderRadius: 18, borderWidth: 2 },
  focusRing: { position: 'absolute', top: -1, left: -1, right: -1, bottom: -1, borderWidth: 2, ...rounded(radius.md + 1) },
  checkFill: { position: 'absolute', top: -2, left: -2, right: -2, bottom: -2, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
});

/**
 * Odškrtnutí série: kroužek se při dotyku hned zmáčkne a fajfka „naskočí“ s malým pružným překmitem.
 * Animace jde přerušit (rychlé dvojí klepnutí plynule otočí směr). Bez vibrace navíc.
 */
function SetCheck({ done, color, onToggle }: { done: boolean; color: string; onToggle: () => void }) {
  const reduce = useReducedMotion();
  const [press] = useState(() => new Animated.Value(1));
  const [mark] = useState(() => new Animated.Value(done ? 1 : 0));
  // potvrzovací puls: po odškrtnutí se od kroužku rozběhne slábnoucí vlna
  const [wave] = useState(() => new Animated.Value(1));
  const was = useRef(done);
  useEffect(() => {
    const fresh = done && !was.current;
    was.current = done;
    if (!fresh || reduce) return;
    wave.setValue(0);
    Animated.timing(wave, { toValue: 1, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }).start();
  }, [done, wave, reduce]);
  useEffect(() => {
    if (reduce) {
      Animated.timing(mark, { toValue: done ? 1 : 0, duration: 120, useNativeDriver: true }).start();
      return;
    }
    spring(mark, done ? 1 : 0, done ? { response: 0.32, damping: 0.6 } : { response: 0.2 }).start();
  }, [done, mark, reduce]);
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done }}
      hitSlop={10}
      onPressIn={() => !reduce && spring(press, 0.86, { response: 0.15 }).start()}
      onPressOut={() => !reduce && spring(press, 1, { response: 0.3 }).start()}
      onPress={onToggle}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          styles.ring,
          {
            borderColor: color,
            opacity: wave.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0] }),
            transform: [{ scale: wave.interpolate({ inputRange: [0, 1], outputRange: [1, 2] }) }],
          },
        ]}
      />
      <Animated.View style={[styles.check, { borderColor: color, transform: [{ scale: press }] }]}>
        <Animated.View
          style={[
            styles.checkFill,
            {
              backgroundColor: color,
              opacity: mark.interpolate({ inputRange: [0, 0.4], outputRange: [0, 1], extrapolate: 'clamp' }),
              transform: [{ scale: reduce ? 1 : mark.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }],
            },
          ]}
        >
          <Ionicons name="checkmark" size={20} color="#FFF" />
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

const NATIVE = Platform.OS !== 'web';

/** Při změně hodnoty prvek krátce „pulzne“ (zvětší se a pružně vrátí) – potvrzení, že se něco započítalo. */
function Pulse({ trigger, children }: { trigger: number; children: React.ReactNode }) {
  const reduce = useReducedMotion();
  const [s] = useState(() => new Animated.Value(1));
  const first = useRef(trigger);
  useEffect(() => {
    if (first.current === trigger || reduce) return;
    first.current = trigger;
    s.setValue(1.12);
    spring(s, 1, { response: 0.35, damping: 0.55 }).start();
  }, [trigger, s, reduce]);
  return <Animated.View style={{ alignSelf: 'flex-start', transform: [{ scale: s }] }}>{children}</Animated.View>;
}

/**
 * Řádek série při tréninku: hotové ustoupí (ztlumí se), aktuální dostane obrys,
 * aby bylo na první pohled jasné, co se zvedá teď.
 */
function SetRow({
  dim,
  current,
  ring,
  style,
  children,
}: {
  dim: boolean;
  current: boolean;
  ring: string;
  style: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const reduce = useReducedMotion();
  const [o] = useState(() => new Animated.Value(dim ? 0.55 : 1));
  const [f] = useState(() => new Animated.Value(current ? 1 : 0));
  useEffect(() => {
    Animated.timing(o, { toValue: dim ? 0.55 : 1, duration: reduce ? 0 : 260, useNativeDriver: NATIVE }).start();
  }, [dim, o, reduce]);
  useEffect(() => {
    Animated.timing(f, { toValue: current ? 1 : 0, duration: reduce ? 0 : 220, useNativeDriver: NATIVE }).start();
  }, [current, f, reduce]);
  return (
    <Animated.View style={[style, { flexDirection: 'row', alignItems: 'center', gap: 8, opacity: o }]}>
      <Animated.View pointerEvents="none" style={[styles.focusRing, { borderColor: ring, opacity: f }]} />
      {children}
    </Animated.View>
  );
}
