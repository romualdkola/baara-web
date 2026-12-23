import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';

import { AdminApi } from '../../core/admin-api';
import { AuthService } from '../../core/auth';
import { CommandPalette } from './command-palette';

@Component({
  imports: [CommandPalette],
  template: `
    <button type="button" id="opener" (click)="open.set(true)">Rechercher</button>
    @if (open()) {
      <app-command-palette (closed)="open.set(false)" />
    }
  `,
})
class Host {
  readonly open = signal(false);
}

describe('Palette d’accès rapide', () => {
  // jsdom ne fournit pas showModal() : on vérifie que la palette s'en remet au navigateur
  const showModal = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  });

  beforeEach(() => {
    showModal.mockClear();
    HTMLDialogElement.prototype.showModal = showModal;
    const none = () => Promise.resolve([]);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { can: () => true } },
        { provide: AdminApi, useValue: { providers: none, clients: none, requests: none } },
      ],
    });
  });

  async function setup() {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    const opener = page.querySelector<HTMLButtonElement>('#opener')!;
    opener.focus();
    opener.click();
    await fixture.whenStable();
    const field = () => page.querySelector<HTMLInputElement>('input')!;
    return {
      page,
      opener,
      field,
      palette: () => page.querySelector<HTMLDialogElement>('dialog.palette'),
      hits: () => [...page.querySelectorAll('.hit strong')].map((h) => h.textContent),
      settle: () => fixture.whenStable(),
      type: async (text: string) => {
        field().value = text;
        field().dispatchEvent(new Event('input'));
        await fixture.whenStable();
      },
    };
  }

  it('s’ouvre en modale du navigateur, qui garde le focus dedans', async () => {
    const { palette } = await setup();

    expect(palette()).not.toBeNull();
    expect(showModal.mock.contexts[0]).toBe(palette());
    expect(palette()!.getAttribute('aria-label')).toBe('Accès rapide');
  });

  it('désigne le champ de recherche pour recevoir le focus à l’ouverture', async () => {
    const { field } = await setup();

    expect(field().autofocus).toBe(true);
  });

  it('se ferme quand le navigateur la ferme (touche Échap)', async () => {
    const { palette, settle } = await setup();

    palette()!.dispatchEvent(new Event('close'));
    await settle();

    expect(palette()).toBeNull();
  });

  it('se ferme au clic sur le fond, pas au clic dans la palette', async () => {
    const { page, palette, settle } = await setup();

    page.querySelector<HTMLElement>('.palette-foot')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await settle();
    expect(palette()).not.toBeNull();

    palette()!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await settle();
    expect(palette()).toBeNull();
  });

  it('rend le focus à l’élément qui l’a ouverte', async () => {
    const { field, opener, palette, settle } = await setup();
    field().focus();

    palette()!.dispatchEvent(new Event('close'));
    await settle();

    expect(document.activeElement).toBe(opener);
  });

  it('propose les écrans du menu et les filtre à la frappe, sans tenir compte des accents', async () => {
    const { hits, type } = await setup();
    expect(hits()).toContain('Tableau de bord');

    await type('verif');

    expect(hits()).toEqual(['Vérifications']);
  });

  it('ouvre l’écran choisi avec Entrée et se ferme', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const { field, palette, settle, type } = await setup();
    await type('prestataires');

    field().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await settle();

    expect(navigate).toHaveBeenCalledWith(['/providers'], {});
    expect(palette()).toBeNull();
  });
});
