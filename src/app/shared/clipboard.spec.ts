import { vi } from 'vitest';

import { copyText } from './clipboard';

describe('copyText', () => {
  function clipboard(writeText: (text: string) => Promise<void>): void {
    vi.stubGlobal('navigator', { clipboard: { writeText } });
  }

  afterEach(() => vi.unstubAllGlobals());

  it('copie le texte et le confirme', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    clipboard(writeText);

    expect(await copyText('Provisoire-42')).toBe(true);
    expect(writeText).toHaveBeenCalledWith('Provisoire-42');
  });

  it('signale l’échec quand le navigateur refuse la copie', async () => {
    clipboard(() => Promise.reject(new DOMException('refusé', 'NotAllowedError')));

    expect(await copyText('Provisoire-42')).toBe(false);
  });

  it('signale l’échec sans presse-papiers (page non sécurisée)', async () => {
    vi.stubGlobal('navigator', {});

    expect(await copyText('Provisoire-42')).toBe(false);
  });
});
