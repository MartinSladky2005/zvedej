import { usePathname } from 'expo-router';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { api } from '../lib/api';
import type { InboxSummary } from '../lib/types';
import { useAuth } from './AuthProvider';

/** Upozornění v aplikaci, když přijde něco nového (zobrazí InboxToast). */
export interface InboxNotice {
  key: string;
  kind: 'message' | 'request';
  fromId: string;
  fromName: string;
  body: string;
}

interface Ctx {
  unread: number;
  requests: number;
  notice: InboxNotice | null;
  dismissNotice: () => void;
  refresh: () => void;
}

const EMPTY: InboxSummary = { unread: 0, requests: 0, lastMessage: null, lastRequest: null };
const InboxContext = createContext<Ctx>({ unread: 0, requests: 0, notice: null, dismissNotice: () => {}, refresh: () => {} });
const POLL_MS = 15000;

/**
 * Počty nepřečtených zpráv a žádostí o přátelství pro odznáčky + krátké upozornění nahoře,
 * když během používání aplikace přijde nová zpráva nebo žádost.
 */
export function InboxProvider({ children }: { children: React.ReactNode }) {
  const { session } = useAuth();
  const pathname = usePathname();
  const active = !!session && !session.isAnonymous;
  const uid = active ? session!.userId : null;
  // data patří konkrétnímu účtu – po odhlášení / přepnutí se nezobrazí cizí počty
  const [state, setState] = useState<{ owner: string | null; summary: InboxSummary; notice: InboxNotice | null }>({
    owner: null,
    summary: EMPTY,
    notice: null,
  });
  const mine = state.owner === uid && uid !== null;
  const summary = mine ? state.summary : EMPTY;
  const notice = mine ? state.notice : null;
  // co už uživatel viděl – po prvním načtení se neupozorňuje na staré věci
  const seen = useRef<{ msg: string | null; req: string | null } | null>(null);
  const path = useRef(pathname);

  const busy = useRef(false);

  const lastTouch = useRef(0);

  const refresh = useCallback(() => {
    if (!uid || busy.current) return;
    // „jsem v aplikaci“ pro aktivitu přátel – nejvýš jednou za minutu
    if (Date.now() - lastTouch.current > 60000) {
      lastTouch.current = Date.now();
      api.touchPresence().catch(() => {});
    }
    busy.current = true;
    api
      .inbox()
      .finally(() => {
        busy.current = false;
      })
      .then((s) => {
        setState((st) => ({ owner: uid, summary: s, notice: st.owner === uid ? st.notice : null }));
        const msgKey = s.lastMessage?.id ?? null;
        const reqKey = s.lastRequest ? `${s.lastRequest.fromId}:${s.lastRequest.at}` : null;
        const prev = seen.current;
        seen.current = { msg: msgKey, req: reqKey };
        if (!prev) return;
        const here = path.current;
        if (s.lastMessage && msgKey !== prev.msg && here !== `/chat/${s.lastMessage.fromId}`) {
          const n: InboxNotice = {
            key: `m:${msgKey}`,
            kind: 'message',
            fromId: s.lastMessage.fromId,
            fromName: s.lastMessage.fromName,
            body: s.lastMessage.body,
          };
          setState((st) => ({ ...st, notice: n }));
        } else if (s.lastRequest && reqKey && reqKey !== prev.req && here !== '/friends') {
          const n: InboxNotice = {
            key: `r:${reqKey}`,
            kind: 'request',
            fromId: s.lastRequest.fromId,
            fromName: s.lastRequest.fromName,
            body: '',
          };
          setState((st) => ({ ...st, notice: n }));
        }
      })
      .catch(() => {});
  }, [uid]);

  useEffect(() => {
    // odhlášení / jiný účet: na staré věci neupozorňovat
    seen.current = null;
    if (!uid) return;
    refresh();
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') refresh();
    }, POLL_MS);
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') refresh();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [uid, refresh]);

  // po přechodu na jinou obrazovku (např. ze zpráv zpět) hned obnovit odznáčky
  useEffect(() => {
    path.current = pathname;
    refresh();
  }, [pathname, refresh]);

  const dismissNotice = useCallback(() => setState((st) => ({ ...st, notice: null })), []);
  const value = useMemo(
    () => ({ unread: summary.unread, requests: summary.requests, notice, dismissNotice, refresh }),
    [summary.unread, summary.requests, notice, dismissNotice, refresh],
  );
  return <InboxContext.Provider value={value}>{children}</InboxContext.Provider>;
}

export function useInbox() {
  return useContext(InboxContext);
}
