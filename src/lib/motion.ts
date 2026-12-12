import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Platform } from 'react-native';

/**
 * Pružiny podle Apple: místo „tuhosti a tlumení“ se zadává
 * odezva (jak rychle dojede do cíle, v sekundách) a poměr tlumení (1 = bez překmitu).
 * Pružina vždy začíná z aktuální hodnoty na obrazovce, takže jde kdykoli přerušit a otočit.
 */
export function springConfig(response = 0.35, dampingRatio = 1) {
  const mass = 1;
  const stiffness = Math.pow((2 * Math.PI) / response, 2) * mass;
  const damping = (4 * Math.PI * dampingRatio * mass) / response;
  return { stiffness, damping, mass, useNativeDriver: Platform.OS !== 'web' };
}

export function spring(value: Animated.Value, toValue: number, opts?: { response?: number; damping?: number; velocity?: number }) {
  return Animated.spring(value, {
    toValue,
    velocity: opts?.velocity ?? 0,
    ...springConfig(opts?.response, opts?.damping),
    restDisplacementThreshold: 0.5,
    restSpeedThreshold: 0.5,
  });
}

/**
 * Kam by se prvek „dohodil“ setrvačností (stejný vzorec jako u rolování v iOS).
 * velocity je v px/s.
 */
export function project(velocity: number, decelerationRate = 0.998) {
  return ((velocity / 1000) * decelerationRate) / (1 - decelerationRate);
}

/** Pružný odpor za okrajem: čím dál za hranou, tím méně prvek prst následuje. */
export function rubberband(overshoot: number, dimension: number, constant = 0.55) {
  return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
}

let reduced = false;
const listeners = new Set<(v: boolean) => void>();
AccessibilityInfo.isReduceMotionEnabled?.()
  .then((v) => {
    reduced = !!v;
    listeners.forEach((l) => l(reduced));
  })
  .catch(() => {});
AccessibilityInfo.addEventListener?.('reduceMotionChanged', (v) => {
  reduced = !!v;
  listeners.forEach((l) => l(reduced));
});

/** Uživatel si v systému zapnul omezení pohybu: místo posouvání a pružin jen krátké prolnutí. */
export function useReducedMotion() {
  const [v, setV] = useState(reduced);
  useEffect(() => {
    listeners.add(setV);
    return () => {
      listeners.delete(setV);
    };
  }, []);
  return v;
}
