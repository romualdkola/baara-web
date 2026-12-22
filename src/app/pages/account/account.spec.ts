import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AuthService } from '../../core/auth';
import { ThemeService } from '../../core/theme';
import { PasswordPage } from '../login/password';
import { AccountPage } from './account';

describe.each([
  { name: 'Mon compte', type: AccountPage },
  { name: 'Changement obligatoire', type: PasswordPage },
])('Mot de passe : $name', ({ type }) => {
  it('envoie les valeurs saisies, avec un bouton œil sur chaque champ', async () => {
    const changePassword = vi.fn().mockResolvedValue(undefined);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', children: [] }]),
        { provide: AuthService, useValue: { staff: signal(null), changePassword } },
        { provide: ThemeService, useValue: { mode: signal('light'), set: vi.fn() } },
      ],
    });
    const fixture: ComponentFixture<AccountPage | PasswordPage> = TestBed.createComponent<AccountPage | PasswordPage>(type);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    const submit = page.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    expect(submit.disabled).toBe(true);

    for (const [field, text] of [['current', 'provisoire'], ['next', 'phrase-de-test'], ['confirm', 'phrase-de-test']]) {
      const input = page.querySelector<HTMLInputElement>(`#password-${field}`)!;
      input.value = text;
      input.dispatchEvent(new Event('input'));
    }
    await fixture.whenStable();
    expect(page.querySelectorAll('app-password-field button')).toHaveLength(3);
    expect(submit.disabled).toBe(false);

    submit.click();
    await fixture.whenStable();
    expect(changePassword).toHaveBeenCalledWith('provisoire', 'phrase-de-test');
  });
});
