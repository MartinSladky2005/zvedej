import { describe, expect, it } from '@jest/globals';
import { activityLabel, isOnline } from '../src/lib/presence';

const t = (k: string, v?: Record<string, string | number>) => (v ? `${k}:${v.n}` : k);
const now = Date.parse('2026-12-16T12:00:00Z');
const ago = (min: number) => new Date(now - min * 60000).toISOString();

describe('aktivita přátel', () => {
  it('do 2,5 min je aktivní teď', () => {
    expect(isOnline(ago(1), now)).toBe(true);
    expect(activityLabel(ago(1), t as never, now)).toBe('soc.activeNow');
  });
  it('potom v minutách a hodinách', () => {
    expect(isOnline(ago(5), now)).toBe(false);
    expect(activityLabel(ago(12), t as never, now)).toBe('soc.activeMin:12');
    expect(activityLabel(ago(150), t as never, now)).toBe('soc.activeHours:3');
  });
  it('starší než den ani bez údaje se neukazuje', () => {
    expect(activityLabel(ago(60 * 30), t as never, now)).toBeNull();
    expect(activityLabel(null, t as never, now)).toBeNull();
  });
});
