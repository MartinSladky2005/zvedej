/** Obrazovky, které smí otevřít klepnutí na upozornění (cokoli jiného se ignoruje). */
const ALLOWED = ['/training', '/plans', '/log/', '/team', '/chat/', '/friends', '/user/', '/messages'];

/** Je to obyčejná webová adresa (https:)? Brání otevření javascript:, data: a podobných schémat z cizích dat. */
export function isSafeWebUrl(url: unknown): url is string {
  if (typeof url !== 'string' || url.length > 2000) return false;
  try {
    return new URL(url).protocol === 'https:';
  } catch {
    return false;
  }
}

/** Je to vnitřní cesta aplikace? Žádné cizí adresy, schémata (javascript:, https:) ani „//host“. */
export function isSafeAppPath(url: unknown): url is string {
  if (typeof url !== 'string' || url.length > 300) return false;
  if (!url.startsWith('/') || url.startsWith('//') || url.includes(':') || url.includes('\\')) return false;
  return url === '/' || ALLOWED.some((p) => url.startsWith(p));
}
