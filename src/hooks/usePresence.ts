import { useEffect, useState } from 'react';
import { api } from '../lib/api';

/** aktivita přátel, obnovuje se každých 30 s; kdo svou aktivitu nesdílí, nevidí ani cizí */
export function usePresence(userIds: string[], enabled = true) {
  const key = enabled ? [...userIds].sort().join(',') : '';
  const [map, setMap] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!key) return;
    let alive = true;
    const load = () =>
      api
        .presence(key.split(','))
        .then((m) => alive && setMap(m))
        .catch(() => {});
    load();
    const id = setInterval(load, 30000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [key]);
  return key ? map : {};
}
