import { Component, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Icon } from './icon';

/**
 * Fenêtre de confirmation d'une action qui demande un motif ou une note (refus, suspension, réactivation).
 * Les motifs proposés remplissent le champ, qui reste modifiable.
 */
@Component({
  selector: 'app-reason-dialog',
  imports: [FormsModule, Icon],
  template: `
    <div class="dialog-backdrop" (click)="cancelled.emit()">
      <div class="dialog" role="dialog" aria-modal="true" [attr.aria-label]="title()" (click)="$event.stopPropagation()">
        <div class="dialog-header">
          <h2>{{ title() }}</h2>
          <button type="button" class="btn icon small ghost" aria-label="Fermer" (click)="cancelled.emit()">
            <app-icon name="close" [size]="18" />
          </button>
        </div>
        <div class="dialog-body">
          @if (message()) {
            <p class="muted" style="margin: 0">{{ message() }}</p>
          }
          @if (presets().length) {
            <div class="row">
              @for (preset of presets(); track preset) {
                <button type="button" class="btn small" [class.light]="text() !== preset" [class.light-green]="text() === preset"
                  [attr.aria-pressed]="text() === preset" (click)="text.set(preset)">
                  {{ preset }}
                </button>
              }
            </div>
          }
          <label class="field">
            {{ fieldLabel() }}
            <textarea [ngModel]="text()" (ngModelChange)="text.set($event)" [attr.maxlength]="maxLength()"></textarea>
          </label>
        </div>
        <div class="dialog-footer">
          <button type="button" class="btn light" (click)="cancelled.emit()">Annuler</button>
          <button
            type="button"
            class="btn"
            [class.terra]="tone() === 'terra'"
            [class.green]="tone() === 'green'"
            [disabled]="busy() || (required() && !text().trim())"
            (click)="confirmed.emit(text().trim())"
          >
            {{ confirmLabel() }}
          </button>
        </div>
      </div>
    </div>
  `,
})
export class ReasonDialog {
  readonly title = input.required<string>();
  readonly message = input('');
  readonly fieldLabel = input('Motif');
  readonly confirmLabel = input('Confirmer');
  readonly tone = input<'terra' | 'green'>('terra');
  readonly presets = input<string[]>([]);
  readonly required = input(true);
  readonly maxLength = input(1000);
  readonly busy = input(false);

  readonly confirmed = output<string>();
  readonly cancelled = output<void>();

  protected readonly text = signal('');
}
