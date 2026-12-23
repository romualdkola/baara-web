import { Component, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Dialog } from './dialog';

/**
 * Fenêtre de confirmation d'une action qui demande un motif ou une note (refus, suspension, réactivation).
 * Les motifs proposés remplissent le champ, qui reste modifiable.
 */
@Component({
  selector: 'app-reason-dialog',
  imports: [FormsModule, Dialog],
  template: `
    <app-dialog [heading]="title()" (closed)="cancelled.emit()">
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
        <textarea autofocus [ngModel]="text()" (ngModelChange)="text.set($event)" [attr.maxlength]="maxLength()"></textarea>
      </label>
      <ng-container dialogFooter>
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
      </ng-container>
    </app-dialog>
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
