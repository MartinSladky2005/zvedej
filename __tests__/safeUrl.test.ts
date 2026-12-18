import { describe, expect, it } from '@jest/globals';
import { isSafeAppPath, isSafeWebUrl } from '../src/lib/safePath';
import { WEB_URL } from '../src/lib/config';

describe('isSafeWebUrl', () => {
  it('pustí jen https adresy', () => {
    expect(isSafeWebUrl('https://garpwfoocaolslxargee.supabase.co/storage/v1/object/public/challenge-videos/a/b.mp4')).toBe(true);
    expect(isSafeWebUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeWebUrl('JaVaScRiPt:alert(1)')).toBe(false);
    expect(isSafeWebUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
    expect(isSafeWebUrl('http://example.com/video.mp4')).toBe(false);
    expect(isSafeWebUrl('')).toBe(false);
    expect(isSafeWebUrl(null)).toBe(false);
    expect(isSafeWebUrl('nesmysl')).toBe(false);
  });
});

describe('isSafeAppPath', () => {
  it('odmítne cizí adresy a schémata', () => {
    expect(isSafeAppPath('/chat/123')).toBe(true);
    expect(isSafeAppPath('//evil.example/chat/')).toBe(false);
    expect(isSafeAppPath('javascript:alert(1)')).toBe(false);
    expect(isSafeAppPath('/admin')).toBe(false);
  });
});

describe('WEB_URL', () => {
  it('výchozí adresa je skutečný web aplikace (ne cizí doména)', () => {
    if (!process.env.EXPO_PUBLIC_WEB_URL) expect(WEB_URL).toBe('https://martinsladky2005.github.io/zvedej/');
  });
});
