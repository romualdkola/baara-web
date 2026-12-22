import { NgTemplateOutlet } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ToolbarActions, ToolbarService } from './toolbar';

@Component({
  imports: [NgTemplateOutlet, ToolbarActions],
  template: `
    <header><ng-container [ngTemplateOutlet]="toolbar.actions()" /></header>
    @if (page() === 'a') {
      <ng-template appToolbar><button>Action A</button></ng-template>
    }
    @if (page() === 'b') {
      <ng-template appToolbar><button>Action B</button></ng-template>
    }
  `,
})
class Host {
  readonly toolbar = inject(ToolbarService);
  readonly page = signal<'a' | 'b' | null>('a');
}

describe('ToolbarActions', () => {
  async function render(page: 'a' | 'b' | null, fixture = TestBed.createComponent(Host)) {
    fixture.componentInstance.page.set(page);
    await fixture.whenStable();
    return { fixture, header: fixture.nativeElement.querySelector('header').textContent.trim() as string };
  }

  it('affiche les actions de la page dans le cadre', async () => {
    expect((await render('a')).header).toBe('Action A');
  });

  it('remplace les actions quand la page change, dans les deux sens', async () => {
    const { fixture } = await render('a');
    expect((await render('b', fixture)).header).toBe('Action B');
    expect((await render('a', fixture)).header).toBe('Action A');
  });

  it('vide la barre quand la page n’a pas d’actions', async () => {
    const { fixture } = await render('a');
    expect((await render(null, fixture)).header).toBe('');
  });
});
