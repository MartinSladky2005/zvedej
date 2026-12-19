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

/** Odkaz mailto: jen pro obyčejnou e-mailovou adresu – cizí text nesmí přidat ?bcc=, &body= apod. (audit I-03). */
export function safeMailto(email: unknown, subject: string): string | null {
  if (typeof email !== 'string' || email.length > 254) return null;
  if (!/^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/.test(email)) return null;
  return `mailto:${email}?subject=${encodeURIComponent(subject)}`;
}

/** Je to vnitřní cesta aplikace? Žádné cizí adresy, schémata (javascript:, https:) ani „//host“. */
export function isSafeAppPath(url: unknown): url is string {
  if (typeof url !== 'string' || url.length > 300) return false;
  if (!url.startsWith('/') || url.startsWith('//') || url.includes(':') || url.includes('\\')) return false;
  return url === '/' || ALLOWED.some((p) => url.startsWith(p));
}
