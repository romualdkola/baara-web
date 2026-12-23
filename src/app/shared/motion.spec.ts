import { vi } from 'vitest';

import { scrollToTop } from './motion';

describe('scrollToTop', () => {
  const scrollTo = vi.fn();

  function prefersReducedMotion(reduced: boolean): void {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: reduced && query === '(prefers-reduced-motion: reduce)' }));
  }

  beforeEach(() => {
    scrollTo.mockClear();
    vi.stubGlobal('scrollTo', scrollTo);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('remonte en douceur en haut de la page', () => {
    prefersReducedMotion(false);

    scrollToTop();

    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
  });

  it('remonte sans animation pour qui a demandé moins de mouvement', () => {
    prefersReducedMotion(true);

    scrollToTop();

    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'auto' });
  });
});
