import { describe, expect, test } from '@jest/globals';
import { confirm, subscribeDialogs, undoToast, type DialogRequest } from '../src/lib/dialog';

describe('Dialogy', () => {
  test('potvrzení vrátí volbu uživatele', async () => {
    const off = subscribeDialogs((r: DialogRequest) => {
      if (r.kind === 'confirm') r.resolve(false);
    });
    await expect(confirm('Zahodit změny?', { ok: 'Zahodit', cancel: 'Zpět', destructive: true })).resolves.toBe(false);
    off();
  });
  test('toast s akcí Vrátit předá akci zobrazení', () => {
    let got: DialogRequest | null = null;
    const off = subscribeDialogs((r: DialogRequest) => {
      got = r;
    });
    let undone = 0;
    undoToast('Trénink smazán', 'Vrátit', () => undone++);
    const req = got as unknown as { kind: string; action?: { label: string; onPress: () => void } };
    expect(req.kind).toBe('toast');
    expect(req.action?.label).toBe('Vrátit');
    req.action?.onPress();
    expect(undone).toBe(1);
    off();
  });
});
