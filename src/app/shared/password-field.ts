import { ChangeDetectionStrategy, Component, computed, effect, input, model, signal } from '@angular/core';

import { Icon } from './icon';

/** Champ de mot de passe avec un bouton œil. La saisie est masquée au départ, et de nouveau quand le champ est vidé. */
@Component({
  selector: 'app-password-field',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'field' },
  template: `
    <label [attr.for]="id()">{{ label() }}</label>
    <div class="box">
      <input
        [id]="id()"
        [type]="visible() ? 'text' : 'password'"
        [attr.name]="name()"
        [attr.autocomplete]="autocomplete()"
        autocapitalize="none"
        spellcheck="false"
        required
        [value]="value()"
        (input)="value.set($any($event.target).value)"
      />
      <button
        class="toggle"
        type="button"
        [attr.aria-controls]="id()"
        [attr.aria-label]="action() + ' « ' + label() + ' »'"
        [title]="action()"
        (click)="toggle()"
      >
        <app-icon [name]="visible() ? 'eye-off' : 'eye'" [size]="18" />
      </button>
    </div>
  `,
  styles: `
    .box {
      position: relative;
      display: flex;
    }
    input {
      flex: 1;
      min-width: 0;
      padding-right: 48px;
    }
    /* Edge ajoute son propre bouton œil : on garde seulement le nôtre. */
    input::-ms-reveal {
      display: none;
    }
    .toggle {
      position: absolute;
      inset: 0 0 0 auto;
      width: 44px;
      display: grid;
      place-items: center;
      border: 0;
      border-radius: var(--radius-sm);
      background: transparent;
      color: var(--ink-soft);
      cursor: pointer;
    }
    .toggle:hover {
      color: var(--ink);
    }
  `,
})
export class PasswordField {
  readonly label = input.required<string>();
  readonly name = input.required<string>();
  readonly autocomplete = input.required<'current-password' | 'new-password'>();
  readonly value = model('');

  protected readonly visible = signal(false);
  protected readonly id = computed(() => `password-${this.name()}`);
  protected readonly action = computed(() => (this.visible() ? 'Masquer' : 'Afficher'));

  constructor() {
    effect(() => {
      if (!this.value()) this.visible.set(false);
    });
  }

  protected toggle(): void {
    this.visible.update((visible) => !visible);
  }
}
