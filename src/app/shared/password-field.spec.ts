import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { PasswordField } from './password-field';

@Component({
  imports: [PasswordField],
  template: `
    <form (submit)="sent = true">
      <app-password-field label="Actuel" name="current" autocomplete="current-password" [(value)]="current" />
      <app-password-field label="Nouveau" name="next" autocomplete="new-password" [(value)]="next" />
    </form>
  `,
})
class Host {
  current = '';
  next = '';
  sent = false;
}

describe('Champ de mot de passe', () => {
  async function setup() {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    const input = (name: string) => page.querySelector<HTMLInputElement>(`#password-${name}`)!;
    return {
      fixture,
      page,
      input,
      type: async (name: string, text: string) => {
        input(name).value = text;
        input(name).dispatchEvent(new Event('input'));
        await fixture.whenStable();
      },
      toggle: async (name: string) => {
        page.querySelector<HTMLButtonElement>(`[aria-controls="password-${name}"]`)!.click();
        await fixture.whenStable();
      },
    };
  }

  it('est masqué au départ et relié à son libellé', async () => {
    const { input } = await setup();

    expect(input('current').type).toBe('password');
    expect(input('current').autocomplete).toBe('current-password');
    expect(input('current').labels![0].textContent).toBe('Actuel');
  });

  it('s’affiche puis se masque sans envoyer le formulaire ni perdre la saisie', async () => {
    const { fixture, input, page, toggle, type } = await setup();
    await type('current', 'essai');

    await toggle('current');
    expect(input('current').type).toBe('text');
    expect(input('current').value).toBe('essai');
    expect(page.querySelector('[aria-controls="password-current"]')!.getAttribute('aria-label')).toBe('Masquer « Actuel »');

    await toggle('current');
    expect(input('current').type).toBe('password');
    expect(fixture.componentInstance.current).toBe('essai');
    expect(fixture.componentInstance.sent).toBe(false);
  });

  it('n’affiche que le champ demandé', async () => {
    const { input, toggle } = await setup();

    await toggle('next');

    expect(input('next').type).toBe('text');
    expect(input('current').type).toBe('password');
  });

  it('se masque de nouveau quand le champ est vidé', async () => {
    const { input, toggle, type } = await setup();
    await type('next', 'essai');
    await toggle('next');

    await type('next', '');

    expect(input('next').type).toBe('password');
  });
});
