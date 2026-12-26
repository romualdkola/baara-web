import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';

import { AdminApi } from '../../core/admin-api';
import { AuthService } from '../../core/auth';
import { ReviewDetail } from '../../core/models';
import { ReviewPage } from './review';

const dossier = (documents: ReviewDetail['documents']): ReviewDetail => ({
  id: 12,
  status: 'APPROVED',
  reason: null,
  submittedAt: '2026-09-01T10:00:00Z',
  reviewedAt: '2026-09-02T10:00:00Z',
  reviewedBy: 'Aïcha',
  accountId: 3,
  fullName: 'Moussa Diallo',
  phone: '+22670000000',
  accountStatus: 'ACTIVE',
  accountCreatedAt: '2026-08-30T10:00:00Z',
  businessId: 5,
  businessName: 'Diallo Plomberie',
  description: null,
  yearsExperience: null,
  radiusKm: 10,
  trades: [],
  documents,
  previous: [],
  history: [],
});

describe('visionneuse des pièces', () => {
  const documentUrl = vi.fn<(id: number) => Promise<string>>();

  async function open(documents: ReviewDetail['documents'], moderator = true) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AdminApi, useValue: { verification: () => Promise.resolve(dossier(documents)), documentUrl } },
        { provide: AuthService, useValue: { can: () => moderator } },
      ],
    });
    const fixture = TestBed.createComponent(ReviewPage);
    fixture.componentRef.setInput('id', '12');
    await settle(fixture);
    return fixture;
  }

  async function settle(fixture: { whenStable(): Promise<unknown>; detectChanges(): void }) {
    for (let i = 0; i < 3; i++) {
      fixture.detectChanges();
      await fixture.whenStable();
      // Les réponses simulées sont des promesses qu'Angular ne suit pas : on les laisse toutes se terminer
      await new Promise((resolve) => setTimeout(resolve));
    }
    fixture.detectChanges();
  }

  const viewer = (fixture: { nativeElement: HTMLElement }) => fixture.nativeElement.querySelector('.viewer')!;

  beforeEach(() => documentUrl.mockReset().mockResolvedValue('/piece.jpg'));

  it('dit qu’une pièce a été effacée, sans la demander à l’API', async () => {
    const fixture = await open([{ id: 1, type: 'ID_FRONT', erasedAt: '2026-12-01T03:50:00Z' }]);
    expect(viewer(fixture).textContent).toContain('Pièce effacée le');
    expect(viewer(fixture).textContent).not.toContain('Chargement');
    expect(documentUrl).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('[role=alert]')).toBeNull();
  });

  it('le dit aussi au support, qui ne peut pas ouvrir les pièces', async () => {
    const fixture = await open([{ id: 1, type: 'SELFIE', erasedAt: '2026-12-01T03:50:00Z' }], false);
    expect(viewer(fixture).textContent).toContain('Pièce effacée le');
  });

  it('affiche encore les autres pièces du dossier', async () => {
    const fixture = await open([
      { id: 1, type: 'ID_FRONT', erasedAt: '2026-12-01T03:50:00Z' },
      { id: 4, type: 'PORTFOLIO', erasedAt: null },
    ]);
    fixture.nativeElement.querySelectorAll('.tab')[1].click();
    await settle(fixture);
    expect(documentUrl).toHaveBeenCalledWith(4);
    expect(viewer(fixture).querySelector('img')?.getAttribute('src')).toBe('/piece.jpg');
  });

  // L'API actuelle ne renvoie pas encore erasedAt
  it('charge une pièce sans date d’effacement', async () => {
    const fixture = await open([{ id: 1, type: 'ID_FRONT' }]);
    expect(viewer(fixture).querySelector('img')).not.toBeNull();
  });

  it('n’annonce plus un chargement quand il a échoué, et réessaie en revenant sur la pièce', async () => {
    documentUrl.mockRejectedValueOnce(new HttpErrorResponse({ status: 0 }));
    const fixture = await open([
      { id: 1, type: 'ID_FRONT' },
      { id: 2, type: 'ID_BACK' },
    ]);
    expect(viewer(fixture).textContent).toContain('Pièce indisponible');
    const tabs = fixture.nativeElement.querySelectorAll('.tab');
    tabs[1].click();
    await settle(fixture);
    tabs[0].click();
    await settle(fixture);
    expect(viewer(fixture).querySelector('img')).not.toBeNull();
  });
});
