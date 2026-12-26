import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AdminApi } from '../../core/admin-api';
import { MissionOutcomeRow } from '../../core/models';
import { completionRate, MissionOutcomesPage, needsAttention } from './mission-outcomes';

const row = (over: Partial<MissionOutcomeRow> = {}): MissionOutcomeRow => ({
  businessId: 3,
  businessName: 'Atelier Awa',
  assigned: 10,
  completed: 8,
  running: 1,
  cancelledByProvider: 0,
  cancelledByClient: 1,
  cancelledByTeam: 0,
  cancelledUnknown: 0,
  workDoneAnyway: 0,
  followUpNo: 0,
  followUpPending: 0,
  expired: 0,
  ...over,
});

async function open(rows: MissionOutcomeRow[]) {
  const asked: number[] = [];
  const api = {
    missionOutcomes: async (days: number) => {
      asked.push(days);
      return rows;
    },
  };
  TestBed.configureTestingModule({
    imports: [MissionOutcomesPage],
    providers: [provideRouter([]), { provide: AdminApi, useValue: api }],
  });
  const fixture = TestBed.createComponent(MissionOutcomesPage);
  const settle = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  await settle();
  const root = fixture.nativeElement as HTMLElement;
  const button = (label: string) => [...root.querySelectorAll('button')].find((b) => b.textContent?.trim() === label)!;
  return { root, button, settle, asked };
}

describe('suivi des missions par artisan', () => {
  it('liste les artisans sur 90 jours, avec un lien vers leur fiche', async () => {
    const page = await open([row()]);

    expect(page.asked).toEqual([90]);
    const link = page.root.querySelector('a.cell-main') as HTMLAnchorElement;
    expect(link.textContent).toContain('Atelier Awa');
    expect(link.getAttribute('href')).toBe('/providers/3');
    // 8 menées à terme sur 9 missions closes
    expect(page.root.textContent).toContain('89 %');
  });

  it('met en avant l’artisan dont un client dit que le travail a été fait malgré l’annulation', async () => {
    const page = await open([row({ businessId: 4, businessName: 'Salif', workDoneAnyway: 2, cancelledByClient: 3 }), row()]);

    const rows = [...page.root.querySelectorAll('tbody tr')];
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toContain('À regarder');
    expect(rows[1].textContent).not.toContain('À regarder');
  });

  it('dit en une colonne combien de missions ont été annulées, et par qui', async () => {
    const page = await open([row({ cancelledByProvider: 2, cancelledByClient: 3, cancelledByTeam: 1 }), row({ businessId: 5, cancelledByClient: 0 })]);

    const cells = [...page.root.querySelectorAll('tbody tr')].map((tr) => tr.querySelectorAll('td')[3].textContent!.replace(/\s+/g, ' ').trim());
    expect(cells[0]).toBe('6 artisan : 2 · client : 3 · équipe : 1');
    expect(cells[1]).toBe('0');
    // Le tableau tient en cinq colonnes : la dernière, la plus importante, reste à l'écran
    expect(page.root.querySelectorAll('thead th')).toHaveLength(5);
  });

  it('compte à part les missions closes d’office, restées sans suite', async () => {
    const page = await open([row({ cancelledByClient: 1, expired: 2 })]);

    const cell = page.root.querySelector('tbody tr')!.querySelectorAll('td')[3].textContent!.replace(/\s+/g, ' ').trim();
    expect(cell).toBe('3 client : 1 · sans suite : 2');
  });

  it('s’affiche encore avec une API qui ne compte pas les missions sans suite', async () => {
    const { expired: _absent, ...older } = row({ cancelledByClient: 1 });
    const page = await open([older as MissionOutcomeRow]);

    const cell = page.root.querySelector('tbody tr')!.querySelectorAll('td')[3].textContent!.replace(/\s+/g, ' ').trim();
    expect(cell).toBe('1 client : 1');
    expect(page.root.textContent).toContain('89 %');
  });

  it('relit la liste quand la période change', async () => {
    const page = await open([row()]);

    page.button('30 jours').click();
    await page.settle();
    page.button('Depuis le début').click();
    await page.settle();

    expect(page.asked).toEqual([90, 30, 0]);
  });

  it('dit quand aucune mission n’a été attribuée sur la période', async () => {
    const page = await open([]);

    expect(page.root.textContent).toContain('Aucune mission attribuée sur cette période.');
    expect(page.root.querySelector('table')).toBeNull();
  });
});

describe('completionRate', () => {
  it('rapporte les missions menées à terme aux missions closes, sans celles en cours', () => {
    expect(completionRate(row())).toBeCloseTo(8 / 9);
  });

  it('ne dit rien tant qu’aucune mission n’est close', () => {
    expect(completionRate(row({ assigned: 2, completed: 0, running: 2, cancelledByClient: 0 }))).toBeNull();
  });

  it('compte contre l’artisan une mission restée sans suite', () => {
    expect(completionRate(row({ assigned: 4, completed: 2, running: 0, cancelledByClient: 0, expired: 2 }))).toBe(0.5);
  });

  it('ne compte pas contre l’artisan une mission annulée par l’équipe', () => {
    expect(completionRate(row({ assigned: 3, completed: 2, running: 0, cancelledByClient: 0, cancelledByTeam: 1 }))).toBe(1);
  });
});

describe('needsAttention', () => {
  it('signale un travail fait malgré l’annulation, même une seule fois', () => {
    expect(needsAttention(row({ workDoneAnyway: 1 }))).toBe(true);
  });

  it('signale un artisan dont la plupart des missions closes ont été annulées', () => {
    expect(needsAttention(row({ assigned: 5, completed: 1, running: 0, cancelledByProvider: 2, cancelledByClient: 2 }))).toBe(true);
  });

  it('signale un artisan dont les missions restent sans suite', () => {
    expect(needsAttention(row({ assigned: 4, completed: 1, running: 0, cancelledByClient: 0, expired: 3 }))).toBe(true);
  });

  it('ne tire aucune conclusion de une ou deux missions', () => {
    expect(needsAttention(row({ assigned: 2, completed: 0, running: 0, cancelledByProvider: 1, cancelledByClient: 1 }))).toBe(false);
  });

  it('laisse tranquille un artisan qui mène ses missions à terme', () => {
    expect(needsAttention(row())).toBe(false);
  });
});
