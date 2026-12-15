import { Platform, type ViewStyle } from 'react-native';

export interface Palette {
  bg: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textMuted: string;
  primary: string;
  primaryStrong: string;
  primarySoft: string;
  /** modrá pro text a ikony (v tmavém režimu světlejší, aby byla čitelná) */
  primaryText: string;
  onPrimary: string;
  /** červený akcent z české vlajky */
  accent: string;
  accentSoft: string;
  /** červená pro text (v tmavém režimu světlejší) */
  accentText: string;
  danger: string;
  success: string;
  /** zelená pro drobný text (na světlém pozadí tmavší odstín kvůli čitelnosti) */
  successText: string;
  like: string;
  tabBar: string;
  overlay: string;
  /** barvy typů závodů */
  mcr: string;
  liga: string;
  other: string;
}

/** Barvy české státní vlajky: modrá #11457E, červená #D7141A, bílá */
export const FLAG = { blue: '#11457E', red: '#D7141A', white: '#FFFFFF' };

export const BLUE = {
  50: '#EEF3F9',
  100: '#DCE7F4',
  200: '#A9BFDC',
  300: '#6F93C3',
  400: '#3F6FAE',
  500: '#1A56A0',
  600: '#11457E',
  700: '#0B3260',
  800: '#082447',
  900: '#071B35',
  950: '#07142A',
};

export const lightPalette: Palette = {
  bg: '#FFFFFF',
  surface: '#F5F7FA',
  surfaceAlt: '#EEF3F9',
  border: '#DCE3EC',
  text: '#0B1B33',
  textMuted: '#52627A',
  primary: FLAG.blue,
  primaryStrong: '#0B3260',
  primarySoft: '#DCE7F4',
  primaryText: FLAG.blue,
  onPrimary: '#FFFFFF',
  accent: FLAG.red,
  accentSoft: '#F9DCDD',
  accentText: FLAG.red,
  danger: '#D7141A',
  success: '#2E9E4F',
  successText: '#1F7A3A',
  like: FLAG.red,
  tabBar: '#FFFFFF',
  overlay: 'rgba(7,20,42,0.55)',
  mcr: FLAG.red,
  liga: FLAG.blue,
  other: '#6B7A90',
};

export const darkPalette: Palette = {
  // grafit s jemným modrým nádechem: plochy se od sebe liší světlostí, modrá zůstává jen pro akce a zvýraznění
  bg: '#0D1117',
  surface: '#171C25',
  surfaceAlt: '#1F2531',
  border: '#2A3240',
  text: '#F3F5F8',
  textMuted: '#A0AABB',
  // plochy s bílým textem (kontrast 5,1 : 1); text a ikony mají světlejší primaryText (8,3 : 1)
  primary: '#2F6EC0',
  primaryStrong: '#8CB8EE',
  primarySoft: '#1C2B43',
  primaryText: '#8CB8EE',
  onPrimary: '#FFFFFF',
  accent: '#D7141A',
  accentSoft: '#3A1517',
  accentText: '#FF5A5F',
  danger: '#E5484D',
  success: '#3FB561',
  successText: '#4CC46E',
  like: '#FF5A5F',
  tabBar: '#121720',
  overlay: 'rgba(0,0,0,0.65)',
  mcr: '#D7141A',
  liga: '#8CB8EE',
  other: '#8B93A0',
};

/** tmavě modrá „sportovní“ paleta – profil je v ní vždy, ve světlém i tmavém režimu */
export const sportPalette: Palette = {
  ...darkPalette,
  bg: '#08172C',
  surface: '#10233D',
  surfaceAlt: '#16304F',
  border: '#1E3555',
  text: '#F3F6FA',
  textMuted: '#8FA3BE',
  primarySoft: '#16304F',
  tabBar: '#0B1C33',
};

/** Písmo Plus Jakarta Sans (zaoblené, dobře čitelné) pro nadpisy, čísla a tlačítka; běžné věty a odstavce mají systémové písmo */
export const FONTS = {
  black: 'PlusJakartaSans_800ExtraBold',
  bold: 'PlusJakartaSans_700Bold',
  semi: 'PlusJakartaSans_600SemiBold',
  medium: 'PlusJakartaSans_500Medium',
};

/**
 * Systém zaoblení (Apple-like, „continuous corners“). Jediné místo, kde se mění poloměry v celé aplikaci.
 * xs – drobné štítky a odznaky · sm – čipy, malé ikony · md – tlačítka, pole, řádky
 * lg – karty a panely · xl – velké hero karty · sheet – modální okna, dialogy, spodní listy
 */
export const radius = { xs: 8, sm: 10, md: 14, lg: 20, xl: 24, sheet: 28, pill: 999 };

/** Hladký „squircle“ přechod rohu: iOS přes borderCurve, web přes CSS corner-shape (kde ho prohlížeč umí). */
const CORNER: ViewStyle =
  Platform.OS === 'web'
    ? ({ cornerShape: 'superellipse(1.5)' } as unknown as ViewStyle)
    : { borderCurve: 'continuous' };

/** Zaoblení s plynulým rohem: `...rounded(radius.lg)` */
export function rounded(r: number): ViewStyle {
  return { borderRadius: r, ...CORNER };
}

/** Vnořený prvek uvnitř zaobleného rodiče s odsazením `inset` – roh je soustředný s rodičem. */
export function concentric(outer: number, inset: number): number {
  return Math.max(outer - inset, radius.xs);
}

/** Obrázky a náhledy: poloměr úměrný velikosti (jako ikony iOS), v mezích xs–xl. */
export function radiusFor(size: number): number {
  return Math.round(Math.min(Math.max(size * 0.22, radius.xs), radius.xl));
}
export const space = (n: number) => n * 4;
