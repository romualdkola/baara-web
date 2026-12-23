import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { Dialog } from './dialog';

@Component({
  imports: [Dialog],
  template: `
    <button type="button" id="opener" (click)="open.set(true)">Suspendre</button>
    @if (open()) {
      <app-dialog heading="Suspendre le compte" [wide]="wide()" [persistent]="persistent()" [closeDisabled]="busy()" (closed)="open.set(false)">
        <p id="body">Déconnexion immédiate.</p>
        <ng-container dialogFooter>
          <button type="button" id="cancel" (click)="open.set(false)">Annuler</button>
        </ng-container>
      </app-dialog>
    }
  `,
})
class Host {
  readonly open = signal(false);
  readonly wide = signal(false);
  readonly persistent = signal(false);
  readonly busy = signal(false);
}

describe('Fenêtre modale', () => {
  // jsdom ne fournit pas showModal() : on vérifie que le composant s'en remet au navigateur
  const showModal = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  });

  beforeEach(() => {
    showModal.mockClear();
    HTMLDialogElement.prototype.showModal = showModal;
  });

  async function setup({ persistent = false } = {}) {
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.persistent.set(persistent);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    const opener = page.querySelector<HTMLButtonElement>('#opener')!;
    opener.focus();
    opener.click();
    await fixture.whenStable();
    return {
      fixture,
      page,
      opener,
      dialog: () => page.querySelector('dialog'),
      settle: () => fixture.whenStable(),
    };
  }

  it('s’ouvre en modale du navigateur, qui garde le focus dedans', async () => {
    const { dialog } = await setup();

    expect(showModal).toHaveBeenCalledTimes(1);
    expect(showModal.mock.contexts[0]).toBe(dialog());
  });

  it('porte son titre comme nom accessible', async () => {
    const { dialog, page } = await setup();

    const title = page.querySelector('h2')!;
    expect(title.textContent).toBe('Suspendre le compte');
    expect(dialog()!.getAttribute('aria-labelledby')).toBe(title.id);
  });

  it('affiche le contenu dans le corps et les boutons dans le pied', async () => {
    const { page } = await setup();

    expect(page.querySelector('.dialog-body #body')).not.toBeNull();
    expect(page.querySelector('.dialog-footer #cancel')).not.toBeNull();
    expect(page.querySelector('.dialog-body #cancel')).toBeNull();
  });

  it('se ferme quand le navigateur la ferme (touche Échap)', async () => {
    const { dialog, settle } = await setup();

    dialog()!.dispatchEvent(new Event('close'));
    await settle();

    expect(dialog()).toBeNull();
  });

  it('se ferme par le bouton Fermer', async () => {
    const { dialog, page, settle } = await setup();

    page.querySelector<HTMLButtonElement>('[aria-label="Fermer"]')!.click();
    await settle();

    expect(dialog()).toBeNull();
  });

  it('se ferme au clic sur le fond, pas au clic dans la fenêtre', async () => {
    const { dialog, page, settle } = await setup();

    page.querySelector<HTMLElement>('#body')!.click();
    await settle();
    expect(dialog()).not.toBeNull();

    dialog()!.click();
    await settle();
    expect(dialog()).toBeNull();
  });

  it('rend le focus au bouton qui l’a ouverte', async () => {
    const { page, opener, settle } = await setup();
    const cancel = page.querySelector<HTMLButtonElement>('#cancel')!;
    cancel.focus();
    expect(document.activeElement).toBe(cancel);

    cancel.click();
    await settle();

    expect(document.activeElement).toBe(opener);
  });

  it('rend le focus sans faire défiler la page jusqu’à ce bouton', async () => {
    const { page, opener, settle } = await setup();
    const focus = vi.spyOn(opener, 'focus');

    page.querySelector<HTMLButtonElement>('#cancel')!.click();
    await settle();

    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
  });

  it('s’élargit sur demande', async () => {
    const { dialog, fixture, settle } = await setup();
    expect(dialog()!.classList.contains('wide')).toBe(false);

    fixture.componentInstance.wide.set(true);
    await settle();

    expect(dialog()!.classList.contains('wide')).toBe(true);
  });

  describe('persistante (saisie longue à ne pas perdre)', () => {
    it('ne se ferme ni au clic sur le fond ni sur Échap', async () => {
      const { dialog, settle } = await setup({ persistent: true });

      dialog()!.click();
      const escape = new Event('cancel', { cancelable: true });
      dialog()!.dispatchEvent(escape);
      await settle();

      expect(escape.defaultPrevented).toBe(true);
      expect(dialog()).not.toBeNull();
    });

    it('retient la touche Échap elle-même, pour que le curseur reste où il est', async () => {
      const { dialog } = await setup({ persistent: true });

      const key = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true, bubbles: true });
      dialog()!.querySelector('#body')!.dispatchEvent(key);

      expect(key.defaultPrevented).toBe(true);
    });

    it('se rouvre si le navigateur la ferme malgré tout', async () => {
      const { dialog, settle } = await setup({ persistent: true });

      dialog()!.dispatchEvent(new Event('close'));
      await settle();

      expect(dialog()).not.toBeNull();
      expect(showModal).toHaveBeenCalledTimes(2);
    });

    it('se ferme toujours par le bouton Fermer', async () => {
      const { dialog, page, settle } = await setup({ persistent: true });

      page.querySelector<HTMLButtonElement>('[aria-label="Fermer"]')!.click();
      await settle();

      expect(dialog()).toBeNull();
    });
  });

  it('laisse Échap fermer une fenêtre ordinaire', async () => {
    const { dialog } = await setup();

    const key = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true, bubbles: true });
    dialog()!.querySelector('#body')!.dispatchEvent(key);
    const escape = new Event('cancel', { cancelable: true });
    dialog()!.dispatchEvent(escape);

    expect(key.defaultPrevented).toBe(false);
    expect(escape.defaultPrevented).toBe(false);
  });

  it('désactive le bouton Fermer pendant une action en cours', async () => {
    const { fixture, page, settle } = await setup();
    const close = page.querySelector<HTMLButtonElement>('[aria-label="Fermer"]')!;
    expect(close.disabled).toBe(false);

    fixture.componentInstance.busy.set(true);
    await settle();

    expect(close.disabled).toBe(true);
  });
});
