import { api } from './api';
import { HAS_BACKEND } from './config';
import { isSafeAppPath } from './safePath';

/**
 * Web (PWA): vzdálená oznámení přes Web Push – zprávy, žádosti o přátelství, plán a komentáře od trenéra.
 * Odesílá je databáze přes Edge Function web-push, zobrazuje je service worker (public/sw.js).
 * Na iPhonu fungují jen v aplikaci přidané na plochu (iOS 16.4+). Místní připomínky (trénink, závody)
 * web neumí naplánovat, ty zůstávají jen v mobilní aplikaci.
 */
const hasApi =
  typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

/** oznámení jdou v tomto prohlížeči zapnout */
export const pushSupported = hasApi && HAS_BACKEND;
/** web nemá místní (naplánovaná) oznámení */
export const remindersSupported = false;

/** iPhone/iPad v Safari mimo plochu: oznámení jdou zapnout až po přidání na plochu */
export function needsHomeScreen() {
  if (typeof window === 'undefined') return false;
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone =
    window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
  return ios && !standalone;
}

export interface Reminder {
  id: string;
  at: Date;
  title: string;
  body: string;
  url: string;
}

export function installNotificationHandler() {}

export async function hasNotificationPermission() {
  return pushSupported && Notification.permission === 'granted';
}

/** Musí se volat přímo z klepnutí (Safari se jinak nezeptá). */
export async function requestNotificationPermission(_names: { social: string; reminders: string }) {
  if (!pushSupported) return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') return false;
  try {
    return (await Notification.requestPermission()) === 'granted';
  } catch {
    return false;
  }
}

function keyBytes(base64url: string) {
  const b64 = (base64url + '='.repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(b64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

let lastEndpoint: string | null = null;

/** Přihlásí prohlížeč k odběru a uloží ho k účtu (jen s udělením povolení, bez dotazu). */
export async function registerDevice(lang: string, prefs: { coach: boolean; messages: boolean }, _names: { social: string; reminders: string }) {
  if (!(await hasNotificationPermission())) return;
  try {
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      const key = await api.webPushPublicKey();
      if (!key) return;
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) });
    }
    lastEndpoint = sub.endpoint;
    await api.registerWebPush(sub.toJSON(), lang, prefs);
  } catch {
    // bez signálu nebo zablokované oznámení – zkusíme příště
  }
}

/** Před odhlášením: prohlížeč už nemá dostávat oznámení odhlášeného účtu. */
export async function forgetDevice() {
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    const endpoint = sub?.endpoint ?? lastEndpoint;
    if (endpoint) await api.unregisterPushToken(endpoint);
    await sub?.unsubscribe();
  } catch {}
  lastEndpoint = null;
}

export async function syncReminders(_list: Reminder[], _names: { social: string; reminders: string }) {}

/** Klepnutí na oznámení při otevřené aplikaci: service worker pošle adresu obrazovky. */
export function onNotificationOpen(open: (url: string) => void) {
  if (!hasApi) return () => {};
  const handler = (e: MessageEvent) => {
    const d = e.data as { type?: string; url?: string } | null;
    if (d?.type === 'open-url' && typeof d.url === 'string' && isSafeAppPath(d.url)) open(d.url);
  };
  navigator.serviceWorker.addEventListener('message', handler);
  return () => navigator.serviceWorker.removeEventListener('message', handler);
}
