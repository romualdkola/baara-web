import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, RouterLink } from '@angular/router';
import { vi } from 'vitest';

import { RowLink } from './row-link';

@Component({ template: '' })
class Blank {}

@Component({
  imports: [RowLink, RouterLink],
  template: `
    <table>
      <tbody>
        <tr appRowLink id="row">
          <td id="name"><a id="link" [routerLink]="['/providers', 7]">Démo BTP</a></td>
          <td id="trade">Maçon</td>
          <td><button type="button" id="action" (click)="acted = true">Suspendre</button></td>
        </tr>
        <tr appRowLink id="empty">
          <td id="orphan">Sans lien</td>
        </tr>
      </tbody>
    </table>
  `,
})
class Host {
  acted = false;
}

describe('Ligne de tableau qui ouvre une fiche', () => {
  async function setup() {
    TestBed.configureTestingModule({ providers: [provideRouter([{ path: 'providers/:id', component: Blank }])] });
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl');
    return {
      fixture,
      navigate,
      el: (id: string) => page.querySelector<HTMLElement>(`#${id}`)!,
      opened: () => navigate.mock.calls.map(([url]) => url.toString()),
    };
  }

  it('se signale comme cliquable', async () => {
    const { el } = await setup();

    expect(el('row').classList.contains('clickable')).toBe(true);
  });

  it('n’est pas un arrêt de tabulation : le lien de la ligne suffit au clavier', async () => {
    const { el } = await setup();

    expect(el('row').hasAttribute('tabindex')).toBe(false);
    expect(el('link').getAttribute('href')).toBe('/providers/7');
  });

  it('ouvre la fiche au clic dans une cellule', async () => {
    const { el, opened } = await setup();

    el('trade').click();

    expect(opened()).toEqual(['/providers/7']);
  });

  it('n’ouvre la fiche qu’une fois au clic sur le lien lui-même', async () => {
    const { el, opened } = await setup();

    // Comme la souris : element.click() masquerait un second clic relancé par la ligne
    el('link').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));

    expect(opened()).toEqual(['/providers/7']);
  });

  it('laisse un bouton de la ligne faire son action sans ouvrir la fiche', async () => {
    const { el, fixture, opened } = await setup();

    el('action').click();

    expect(fixture.componentInstance.acted).toBe(true);
    expect(opened()).toEqual([]);
  });

  it('laisse Ctrl ou ⌘ + clic au navigateur, sans changer d’écran', async () => {
    const { el, opened } = await setup();

    el('trade').dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true }));
    el('trade').dispatchEvent(new MouseEvent('click', { bubbles: true, metaKey: true }));
    el('trade').dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }));

    expect(opened()).toEqual([]);
  });

  it('ne fait rien sur une ligne sans lien', async () => {
    const { el, opened } = await setup();

    el('orphan').click();

    expect(opened()).toEqual([]);
  });
});
