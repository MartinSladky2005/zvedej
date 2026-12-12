/** Barva z hex (#RGB / #RRGGBB) s průhledností. */
export function withAlpha(hex: string, alpha: number) {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(full, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

/** Plynulé náběhy/doběhy (smoothstep) – lineární přechod má na začátku a konci viditelnou „hranu“. */
const ease = (x: number) => x * x * (3 - 2 * x);

/**
 * Přechod průhlednosti po plynulé křivce místo dvou bodů.
 * Vrací barvy a polohy pro LinearGradient, `start`/`end` = kde přechod v ploše začíná a končí (0–1).
 */
export function easedGradient(hex: string, fromAlpha: number, toAlpha: number, start = 0, end = 1, steps = 9) {
  const colors: string[] = [];
  const locations: number[] = [];
  for (let i = 0; i < steps; i++) {
    const x = i / (steps - 1);
    const a = fromAlpha + (toAlpha - fromAlpha) * ease(x);
    colors.push(withAlpha(hex, Math.round(a * 1000) / 1000));
    locations.push(start + (end - start) * x);
  }
  return { colors: colors as [string, string, ...string[]], locations: locations as [number, number, ...number[]] };
}
