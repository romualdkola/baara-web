import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { AdminApi } from '../core/admin-api';
import { AuthService } from '../core/auth';
import { AccountActions } from './account-actions';
import { COPY_FAILED } from './clipboard';

@Component({
  imports: [AccountActions],
  template: `<app-account-actions [accountId]="5" status="ACTIVE" subject="Moussa Démo" />`,
})
class Host {}

describe('Actions sur un compte : mot de passe provisoire', () => {
  beforeEach(() => {
    // jsdom ne fournit pas showModal()
    HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { can: () => true } },
        { provide: AdminApi, useValue: { resetPassword: () => Promise.resolve({ temporaryPassword: 'Provisoire-42' }) } },
      ],
    });
  });

  afterEach(() => {
    Reflect.deleteProperty(navigator, 'clipboard');
  });

  function clipboard(writeText: (text: string) => Promise<void>): void {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  }

  /** Réinitialise le mot de passe du compte, jusqu'à l'affichage du mot de passe provisoire. */
  async function setup() {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    const button = (label: string) =>
      [...page.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent.trim() === label)!;
    const click = async (label: string) => {
      button(label).click();
      await fixture.whenStable();
    };
    await click('Réinitialiser le mot de passe');
    await click('Réinitialiser');
    return { page, button, click };
  }

  it('affiche le mot de passe provisoire une fois le compte réinitialisé', async () => {
    const { page, button } = await setup();

    expect(page.querySelector('.secret')!.textContent).toBe('Provisoire-42');
    expect(button('Copier')).toBeDefined();
  });

  it('confirme la copie quand le presse-papiers l’a acceptée', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    clipboard(writeText);
    const { page, button, click } = await setup();

    await click('Copier');

    expect(writeText).toHaveBeenCalledWith('Provisoire-42');
    expect(button('Copié')).toBeDefined();
    expect(page.querySelector('[role="alert"]')).toBeNull();
  });

  it('n’annonce pas « Copié » quand le navigateur refuse, et le dit', async () => {
    clipboard(() => Promise.reject(new DOMException('refusé', 'NotAllowedError')));
    const { page, button, click } = await setup();

    await click('Copier');

    expect(button('Copié')).toBeUndefined();
    expect(button('Copier')).toBeDefined();
    expect(page.querySelector('[role="alert"]')!.textContent).toBe(COPY_FAILED);
  });

  it('présente l’échec de copie comme une erreur, dans l’encart du mot de passe', async () => {
    clipboard(() => Promise.reject(new DOMException('refusé', 'NotAllowedError')));
    const { page, click } = await setup();

    await click('Copier');

    const alert = page.querySelector('.secret-box [role="alert"]')!;
    expect(alert.classList.contains('notice')).toBe(true);
    expect(alert.classList.contains('terra')).toBe(true);
  });

  it('retire le message d’échec dès qu’une nouvelle copie réussit', async () => {
    const writeText = vi.fn().mockRejectedValueOnce(new DOMException('refusé', 'NotAllowedError')).mockResolvedValue(undefined);
    clipboard(writeText);
    const { page, button, click } = await setup();
    await click('Copier');
    expect(page.querySelector('[role="alert"]')).not.toBeNull();

    await click('Copier');

    expect(button('Copié')).toBeDefined();
    expect(page.querySelector('[role="alert"]')).toBeNull();
  });

  it('retire le message d’échec avec le mot de passe, une fois transmis', async () => {
    clipboard(() => Promise.reject(new DOMException('refusé', 'NotAllowedError')));
    const { page, click } = await setup();
    await click('Copier');

    await click('J’ai transmis le mot de passe');

    expect(page.querySelector('.secret')).toBeNull();
    expect(page.querySelector('[role="alert"]')).toBeNull();
  });

  it('repart sans message d’échec pour un nouveau mot de passe', async () => {
    clipboard(() => Promise.reject(new DOMException('refusé', 'NotAllowedError')));
    const { page, click } = await setup();
    await click('Copier');

    await click('Réinitialiser le mot de passe');
    await click('Réinitialiser');

    expect(page.querySelector('.secret')).not.toBeNull();
    expect(page.querySelector('[role="alert"]')).toBeNull();
  });
});
