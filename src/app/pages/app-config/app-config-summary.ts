import { Component, input } from '@angular/core';

import { JournalEntry } from '../../core/models';
import { AgoPipe, DayTimePipe } from '../../shared/format';

/** À côté du formulaire : ce que les réglages saisis changent pour les utilisateurs, et les dernières modifications. */
@Component({
  selector: 'app-config-summary',
  imports: [AgoPipe, DayTimePipe],
  styleUrl: './app-config-summary.scss',
  template: `
    <div style="display: flex; flex-direction: column; gap: 24px">
      <section class="card flush">
        <div class="card-header">
          <div class="card-title">
            <h3>Ce que voient les utilisateurs</h3>
            <span class="muted">Avec ces réglages</span>
          </div>
        </div>
        <div class="card-body">
          <ul class="effects">
            @for (e of effects(); track e) {
              <li>{{ e }}</li>
            }
          </ul>
        </div>
      </section>

      @if (showHistory()) {
        <section class="card flush">
          <div class="card-header">
            <div class="card-title">
              <h3>Dernières modifications</h3>
              <span class="muted">Au journal</span>
            </div>
          </div>
          <div class="card-body">
            @for (h of history(); track h.id) {
              <div class="entry">
                <p>{{ h.note }}</p>
                <span class="small muted"
                  >{{ h.staffName || 'Équipe' }} · {{ h.createdAt | dayTime }} ({{
                    h.createdAt | ago
                  }})</span
                >
              </div>
            } @empty {
              <p class="muted" style="margin: 0">Aucune modification pour l’instant.</p>
            }
          </div>
        </section>
      }
    </div>
  `,
})
export class AppConfigSummary {
  /** Conséquences des réglages saisis, une phrase par ligne. */
  readonly effects = input.required<string[]>();
  readonly history = input<JournalEntry[]>([]);
  /** Le journal n'est montré qu'au super admin. */
  readonly showHistory = input(false);
}
