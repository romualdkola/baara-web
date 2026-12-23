import { vi } from 'vitest';

import { IDLE_LIMIT_MS, IdleWatch } from './idle';

describe('IdleWatch', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    sessionStorage.clear();
  });
  afterEach(() => vi.useRealTimers());

  it('déconnecte après 15 minutes sans clavier ni souris', () => {
    const onIdle = vi.fn();
    const watch = new IdleWatch();
    watch.start(onIdle);

    vi.advanceTimersByTime(IDLE_LIMIT_MS - 60_000);
    expect(onIdle).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2 * 60_000);

    expect(onIdle).toHaveBeenCalledTimes(1);
    watch.stop();
  });

  it('repart de zéro à chaque geste', () => {
    const onIdle = vi.fn();
    const watch = new IdleWatch();
    watch.start(onIdle);

    vi.advanceTimersByTime(IDLE_LIMIT_MS - 60_000);
    document.dispatchEvent(new Event('keydown'));
    vi.advanceTimersByTime(IDLE_LIMIT_MS - 60_000);

    expect(onIdle).not.toHaveBeenCalled();
    watch.stop();
  });

  it('ne surveille plus rien une fois arrêté', () => {
    const onIdle = vi.fn();
    const watch = new IdleWatch();
    watch.start(onIdle);
    watch.stop();

    vi.advanceTimersByTime(2 * IDLE_LIMIT_MS);

    expect(onIdle).not.toHaveBeenCalled();
  });

  /** En veille, le minuteur ne tourne pas : au réveil, le premier geste ne doit pas remettre le compteur à zéro. */
  it('déconnecte au premier geste après une longue veille', () => {
    const onIdle = vi.fn();
    const watch = new IdleWatch();
    watch.start(onIdle);

    vi.setSystemTime(Date.now() + 2 * 60 * 60 * 1000);
    document.dispatchEvent(new Event('pointermove'));

    expect(onIdle).toHaveBeenCalledTimes(1);
    watch.stop();
  });

  it('garde le compte après un rechargement de la page', () => {
    const before = new IdleWatch();
    before.start(vi.fn());
    vi.setSystemTime(Date.now() + IDLE_LIMIT_MS + 1000);

    // Rechargement : la page repart sans avoir arrêté la surveillance précédente
    const onIdle = vi.fn();
    new IdleWatch().start(onIdle);

    expect(onIdle).toHaveBeenCalledTimes(1);
  });

  it('repart de zéro après une déconnexion', () => {
    const first = new IdleWatch();
    first.start(vi.fn());
    vi.setSystemTime(Date.now() + IDLE_LIMIT_MS + 1000);
    first.stop();

    const onIdle = vi.fn();
    const next = new IdleWatch();
    next.start(onIdle);

    expect(onIdle).not.toHaveBeenCalled();
    next.stop();
  });
});
