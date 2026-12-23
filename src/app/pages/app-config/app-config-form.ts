import { Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { AgoPipe, DayTimePipe } from '../../shared/format';
import { Icon } from '../../shared/icon';
import { Draft } from './app-config-draft';

/**
 * Formulaire des réglages de l'app : maintenance, versions, liens des boutiques. Il ne garde rien : chaque saisie
 * remonte à l'écran, qui tient le brouillon, calcule les problèmes et décide de l'enregistrement.
 */
@Component({
  selector: 'app-config-form',
  imports: [FormsModule, AgoPipe, DayTimePipe, Icon],
  styleUrl: './app-config-form.scss',
  template: `
    <form class="card flush" (ngSubmit)="submitted.emit()">
      <div class="card-header">
        <div class="card-title">
          <h2>Réglages</h2>
          @if (updatedAt()) {
            <span class="muted"
              >Modifiés le {{ updatedAt()! | dayTime }} ({{ updatedAt()! | ago }})</span
            >
          }
        </div>
      </div>
      <div class="card-body">
        <div class="toggle" [class.on]="draft().maintenance">
          <span>
            <strong>Mode maintenance</strong>
            <span class="hint"
              >L’app affiche le message ci-dessous à la place de ses écrans, pour tout le
              monde.</span
            >
          </span>
          <button
            type="button"
            class="switch"
            role="switch"
            [attr.aria-checked]="draft().maintenance"
            aria-label="Mode maintenance"
            [disabled]="!canEdit()"
            (click)="set('maintenance', !draft().maintenance)"
          >
            <span></span>
          </button>
        </div>
        <label class="field">
          Message de maintenance
          <textarea
            name="maintenanceMessage"
            rows="3"
            maxlength="300"
            [disabled]="!canEdit()"
            [ngModel]="draft().maintenanceMessage"
            (ngModelChange)="set('maintenanceMessage', $event)"
            placeholder="Nous améliorons le service. Retour vers 14 h."
          ></textarea>
          <span class="counter"
            >{{ draft().maintenanceMessage.length }}/300 · vide : message par défaut</span
          >
        </label>

        <div class="row">
          <label class="field">
            Version minimale
            <input
              name="minVersion"
              required
              maxlength="20"
              [disabled]="!canEdit()"
              [ngModel]="draft().minVersion"
              (ngModelChange)="set('minVersion', $event)"
              placeholder="1.0.0"
            />
            <span class="hint">En dessous, la mise à jour est imposée.</span>
          </label>
          <label class="field">
            Dernière version
            <input
              name="latestVersion"
              maxlength="20"
              [disabled]="!canEdit()"
              [ngModel]="draft().latestVersion"
              (ngModelChange)="set('latestVersion', $event)"
              placeholder="1.2.0"
            />
            <span class="hint">En dessous, elle est seulement proposée.</span>
          </label>
        </div>

        <label class="field">
          Lien Play Store
          <input
            name="androidStoreUrl"
            type="url"
            maxlength="300"
            [disabled]="!canEdit()"
            [ngModel]="draft().androidStoreUrl"
            (ngModelChange)="set('androidStoreUrl', $event)"
            placeholder="https://play.google.com/store/apps/details?id=…"
          />
        </label>
        <label class="field">
          Lien App Store
          <input
            name="iosStoreUrl"
            type="url"
            maxlength="300"
            [disabled]="!canEdit()"
            [ngModel]="draft().iosStoreUrl"
            (ngModelChange)="set('iosStoreUrl', $event)"
            placeholder="https://apps.apple.com/app/id…"
          />
          <span class="hint"
            >Sans lien, l’écran de mise à jour n’a pas de bouton pour ouvrir la
            boutique.</span
          >
        </label>

        @for (p of problems(); track p) {
          <div class="notice terra small">{{ p }}</div>
        }
      </div>
      @if (canEdit()) {
        <div class="card-footer" style="justify-content: flex-end; gap: 8px">
          <button
            type="button"
            class="btn light"
            [disabled]="!dirty() || busy()"
            (click)="resetRequested.emit()"
          >
            Annuler
          </button>
          <button
            type="submit"
            class="btn green"
            [disabled]="!dirty() || problems().length > 0 || busy()"
          >
            <app-icon name="check" [size]="16" /> Enregistrer
          </button>
        </div>
      }
    </form>
  `,
})
export class AppConfigForm {
  readonly draft = input.required<Draft>();
  readonly updatedAt = input<string | null>(null);
  readonly canEdit = input(false);
  /** Problèmes de saisie à afficher sous les champs. */
  readonly problems = input<string[]>([]);
  /** Le brouillon diffère des réglages en vigueur. */
  readonly dirty = input(false);
  readonly busy = input(false);

  /** Champs modifiés par la dernière saisie. */
  readonly changed = output<Partial<Draft>>();
  readonly resetRequested = output<void>();
  readonly submitted = output<void>();

  protected set<K extends keyof Draft>(key: K, value: Draft[K]): void {
    this.changed.emit({ [key]: value } as Partial<Draft>);
  }
}
