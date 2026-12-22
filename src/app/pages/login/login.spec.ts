import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AuthService } from '../../core/auth';
import { LoginPage } from './login';

describe('Mot de passe à la connexion', () => {
  async function setup() {
    const login = vi.fn().mockResolvedValue({ challengeToken: 'defi', enrollment: null });
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: { login } }],
    });
    const fixture = TestBed.createComponent(LoginPage);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    return {
      fixture,
      login,
      page,
      input: () => page.querySelector<HTMLInputElement>('#password-password')!,
      toggle: () => page.querySelector<HTMLButtonElement>('app-password-field button')!,
    };
  }

  it('est masqué au départ', async () => {
    const { input, toggle } = await setup();

    expect(input().type).toBe('password');
    expect(toggle().getAttribute('aria-label')).toBe('Afficher « Mot de passe »');
  });

  it('s’affiche puis se masque avec le bouton, sans envoyer le formulaire ni perdre la saisie', async () => {
    const { fixture, input, login, toggle } = await setup();
    input().value = 'essai';
    input().dispatchEvent(new Event('input'));

    toggle().click();
    await fixture.whenStable();
    expect(input().type).toBe('text');
    expect(input().value).toBe('essai');
    expect(toggle().getAttribute('aria-label')).toBe('Masquer « Mot de passe »');

    toggle().click();
    await fixture.whenStable();
    expect(input().type).toBe('password');
    expect(login).not.toHaveBeenCalled();
  });

  it('est de nouveau masqué quand on recommence la connexion', async () => {
    const { fixture, input, page, toggle } = await setup();
    toggle().click();
    page.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    await vi.waitFor(() => expect(page.querySelector('.code-input')).not.toBeNull());

    page.querySelector<HTMLButtonElement>('.btn.light')!.click();
    await fixture.whenStable();

    expect(input().type).toBe('password');
  });
});
