import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import * as Haptics from 'expo-haptics';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Appearance, Platform } from 'react-native';
import { LOCALES, translate, type Lang, type TKey } from '../lib/i18n';
import { darkPalette, lightPalette, sportPalette, type Palette } from '../lib/theme';
import type { RestSound } from '../lib/restSound';
import { setDecimalSeparator, type Unit } from '../lib/units';

export type ThemeMode = 'light' | 'dark';

export interface Settings {
  theme: ThemeMode;
  lang: Lang;
  unit: Unit;
  barKg: number;
  restSec: number;
  restSound: RestSound;
  restNotify: boolean;
  haptics: boolean;
  autoplay: boolean;
  muted: boolean;
  /** připomínka tréninku v plánovaný den */
  notifyTraining: boolean;
  /** čas připomínky HH:MM */
  notifyTime: string;
  /** nový plán a komentáře od trenéra */
  notifyCoach: boolean;
  notifyMessages: boolean;
  /** závody pořádané mým klubem */
  notifyComp: boolean;
  /** web: výzva k zapnutí upozornění u zpráv byla zavřená */
  pushPromptDismissed: boolean;
}

const KEY = 'zvedej:settings:v1';

function deviceLang(): Lang {
  const code = getLocales()[0]?.languageCode ?? 'cs';
  return code === 'sk' ? 'sk' : code === 'en' ? 'en' : 'cs';
}

const DEFAULTS: Settings = {
  theme: 'light',
  lang: 'cs',
  unit: 'kg',
  barKg: 20,
  restSec: 120,
  restSound: 'bell',
  restNotify: true,
  haptics: true,
  autoplay: true,
  muted: false,
  notifyTraining: false,
  notifyTime: '17:00',
  notifyCoach: true,
  notifyMessages: true,
  notifyComp: true,
  pushPromptDismissed: false,
};

interface Ctx {
  settings: Settings;
  ready: boolean;
  update: (patch: Partial<Settings>) => void;
  t: (key: TKey, vars?: Record<string, string | number>) => string;
  locale: string;
  colors: Palette;
  isDark: boolean;
  tap: (kind?: 'light' | 'medium' | 'success') => void;
}

const SettingsContext = createContext<Ctx | null>(null);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<Settings>({ ...DEFAULTS, lang: deviceLang() });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (raw) {
          const saved = JSON.parse(raw);
          // dřívější volba „Systém“ už neexistuje – převezmeme aktuální vzhled telefonu
          if (saved.theme !== 'light' && saved.theme !== 'dark') saved.theme = Appearance.getColorScheme() === 'dark' ? 'dark' : 'light';
          // zvuk „Pípnutí“ byl nahrazen píšťalkou
          if (saved.restSound === 'beep') saved.restSound = 'whistle';
          setSettings((s) => ({ ...s, ...saved }));
        }
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((s) => {
      const next = { ...s, ...patch };
      AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  setDecimalSeparator(settings.lang === 'en' ? '.' : ',');
  const isDark = settings.theme === 'dark';

  const value = useMemo<Ctx>(
    () => ({
      settings,
      ready,
      update,
      t: (key, vars) => translate(settings.lang, key, vars),
      locale: LOCALES[settings.lang],
      colors: isDark ? darkPalette : lightPalette,
      isDark,
      tap: (kind = 'light') => {
        if (!settings.haptics || Platform.OS === 'web') return;
        if (kind === 'success') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        else
          Haptics.impactAsync(kind === 'medium' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light).catch(
            () => {},
          );
      },
    }),
    [settings, ready, update, isDark],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

/** Část obrazovky ve vlastní (tmavé) paletě – např. profil. */
export function SportTheme({ children }: { children: React.ReactNode }) {
  const parent = useSettings();
  const value = useMemo<Ctx>(() => ({ ...parent, colors: sportPalette, isDark: true }), [parent]);
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const c = useContext(SettingsContext);
  if (!c) throw new Error('useSettings outside provider');
  return c;
}
