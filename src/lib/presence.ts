import type { TKey } from './i18n';

/** do kolika minut od posledního signálu je člověk „aktivní teď“ (aplikace se hlásí každou minutu) */
const ONLINE_MIN = 2.5;

export function isOnline(lastSeen: string | null | undefined, now = Date.now()) {
  return !!lastSeen && now - new Date(lastSeen).getTime() < ONLINE_MIN * 60000;
}

/** „Aktivní teď“ / „Aktivní před 12 min“ / „Aktivní před 3 h“ – starší aktivita se neukazuje */
export function activityLabel(
  lastSeen: string | null | undefined,
  t: (k: TKey, vars?: Record<string, string | number>) => string,
  now = Date.now(),
): string | null {
  if (!lastSeen) return null;
  const min = (now - new Date(lastSeen).getTime()) / 60000;
  if (min < ONLINE_MIN) return t('soc.activeNow');
  if (min < 60) return t('soc.activeMin', { n: Math.max(3, Math.round(min)) });
  if (min < 24 * 60) return t('soc.activeHours', { n: Math.round(min / 60) });
  return null;
}
