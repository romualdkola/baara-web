import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { reloadOnFilter } from './reload-on-filter';

describe('reloadOnFilter', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  function setup() {
    const status = signal<'OPEN' | 'CLOSED'>('OPEN');
    const q = signal('');
    const loads: { status: string; q: string }[] = [];
    TestBed.runInInjectionContext(() =>
      reloadOnFilter(
        () => ({ status: status(), q: q() }),
        (filter) => loads.push(filter),
      ),
    );
    /** Laisse Angular réagir au changement, puis avance l'horloge. */
    const after = (ms: number) => {
      TestBed.tick();
      vi.advanceTimersByTime(ms);
    };
    return { status, q, loads, after };
  }

  it('lit la liste dès l’ouverture de l’écran', () => {
    const { loads, after } = setup();

    after(0);

    expect(loads).toEqual([{ status: 'OPEN', q: '' }]);
  });

  it('relit tout de suite quand on change d’onglet', () => {
    const { status, loads, after } = setup();
    after(0);

    status.set('CLOSED');
    after(0);

    expect(loads.at(-1)).toEqual({ status: 'CLOSED', q: '' });
    expect(loads).toHaveLength(2);
  });

  it('attend un quart de seconde après la dernière lettre d’une recherche', () => {
    const { q, loads, after } = setup();
    after(0);

    q.set('m');
    after(100);
    q.set('ma');
    after(100);
    q.set('mac');
    after(249);
    expect(loads).toHaveLength(1);

    after(1);

    expect(loads).toEqual([
      { status: 'OPEN', q: '' },
      { status: 'OPEN', q: 'mac' },
    ]);
  });

  it('relit tout de suite quand la recherche est effacée', () => {
    const { q, loads, after } = setup();
    q.set('mac');
    after(250);

    q.set('');
    after(0);

    expect(loads.at(-1)).toEqual({ status: 'OPEN', q: '' });
  });

  it('n’interroge plus rien une fois l’écran fermé', () => {
    const { q, loads, after } = setup();
    after(0);
    q.set('mac');
    TestBed.tick();

    TestBed.resetTestingModule();
    vi.advanceTimersByTime(1000);

    expect(loads).toHaveLength(1);
  });
});
