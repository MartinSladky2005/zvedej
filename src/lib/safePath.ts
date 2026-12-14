/** Obrazovky, které smí otevřít klepnutí na upozornění (cokoli jiného se ignoruje). */
const ALLOWED = ['/training', '/plans', '/log/', '/team', '/chat/', '/friends', '/user/', '/messages'];

/** Je to vnitřní cesta aplikace? Žádné cizí adresy, schémata (javascript:, https:) ani „//host“. */
export function isSafeAppPath(url: unknown): url is string {
  if (typeof url !== 'string' || url.length > 300) return false;
  if (!url.startsWith('/') || url.startsWith('//') || url.includes(':') || url.includes('\\')) return false;
  return url === '/' || ALLOWED.some((p) => url.startsWith(p));
}
