/**
 * Konfigurace backendu. Hodnoty se načítají z proměnných prostředí
 * (soubor .env – viz .env.example). Bez nich aplikace běží v demo režimu,
 * kdy jsou data uložena pouze v zařízení.
 */
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

export const HAS_BACKEND = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

export const CSV_BASE = 'https://www.vzpirani.cz';
export const CSV_FEEDS = {
  calendar: `${CSV_BASE}/kalendar?action=atom`,
  news: `${CSV_BASE}/aktuality?action=atom`,
  /** proběhlé závody (HTML archiv kalendáře) */
  archive: `${CSV_BASE}/kalendar?action=archives`,
  results: `${CSV_BASE}/rok-${new Date().getFullYear()}?action=atom`,
};
export type FeedKind = keyof typeof CSV_FEEDS;

/** Limity videí pro výzvu Vzpěrač měsíce */
export const VIDEO_MAX_SECONDS = 60;
export const VIDEO_MAX_MB = 80;

/** veřejná adresa webové aplikace (odkazy pro rodiče, pozvánky) */
export const WEB_URL = process.env.EXPO_PUBLIC_WEB_URL ?? 'https://sladkymartin2005.github.io/zvedej/';

export const FEEDBACK_EMAIL = process.env.EXPO_PUBLIC_FEEDBACK_EMAIL ?? '';

/**
 * Cloudflare Turnstile (CAPTCHA proti robotům) u registrace, přihlášení, hosta a formuláře DSA.
 * Bez klíče se CAPTCHA nezobrazuje (vývoj, demo). Klíč patří i do Supabase → Authentication → Bot protection.
 */
export const TURNSTILE_SITE_KEY = process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY ?? '';

/** Minimální délka nového hesla (stejně nastavit v Supabase → Authentication → Password). Přihlášení starším kratším heslem funguje dál. */
export const PASSWORD_MIN = 8;
