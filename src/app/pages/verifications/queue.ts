import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { AdminApi } from '../../core/admin-api';
import { errorMessage } from '../../core/auth';
import { LiveService } from '../../core/live';
import { QueueItem, VerificationStatus } from '../../core/models';
import { AgoPipe, InitialsPipe, PhonePipe } from '../../shared/format';
import { csvDay, downloadCsv } from '../../shared/csv';
import { Icon } from '../../shared/icon';
import { badge } from '../../shared/labels';
import { reloadOnFilter } from '../../shared/reload-on-filter';
import { RowLink } from '../../shared/row-link';
import { ToolbarActions } from '../../shared/toolbar';

/** File de vérification : dossiers en attente (les plus anciens d'abord), refusés, validés. */
@Component({
  selector: 'app-verification-queue',
  imports: [PhonePipe, FormsModule, RouterLink, RowLink, AgoPipe, InitialsPipe, Icon, ToolbarActions],
  template: `
    <div class="page">
      <p class="page-intro">Les dossiers les plus anciens en premier. Objectif : réponse sous 48 h.</p>
      <ng-template appToolbar>
        <button type="button" class="btn light" [disabled]="!rows().length" (click)="exportCsv()">
          <app-icon name="download" [size]="17" /> Exporter (CSV)
        </button>
      </ng-template>

      @if (error()) {
        <div class="notice terra" role="alert">{{ error() }}</div>
      }

      <section class="card flush">
        <div class="card-header">
          <input class="search" type="search" placeholder="Nom, téléphone, métier" aria-label="Rechercher un dossier"
            [ngModel]="q()" (ngModelChange)="q.set($event)" />
          <div class="tabs" role="group" aria-label="Statut des dossiers">
            @for (t of tabs; track t.value) {
              <button type="button" class="tab" [class.on]="status() === t.value" [attr.aria-pressed]="status() === t.value"
                (click)="status.set(t.value)">{{ t.label }}</button>
            }
          </div>
        </div>
        @if (rows().length) {
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Prestataire</th>
                  <th>Métiers</th>
                  <th>Zone</th>
                  <th>Pièces</th>
                  <th>{{ status() === 'PENDING' ? 'En attente depuis' : 'Décision' }}</th>
                  <th class="text-end">Action</th>
                </tr>
              </thead>
              <tbody>
                @for (p of rows(); track p.id) {
                  <tr appRowLink>
                    <td>
                      <div class="cell-user">
                        <span class="avatar">{{ p.fullName || p.businessName | initials }}</span>
                        <span>
                          <a class="cell-main" [routerLink]="['/verifications', p.id]">{{ p.fullName || p.businessName }}</a>
                          <div class="cell-sub">{{ p.phone | phone }}</div>
                        </span>
                      </div>
                    </td>
                    <td>{{ p.trades || '—' }}</td>
                    <td>{{ p.radiusKm }} km</td>
                    <td><span class="pill green-soft">{{ p.documentCount }} pièce{{ p.documentCount > 1 ? 's' : '' }}</span></td>
                    <td>
                      @if (status() === 'PENDING') {
                        <span class="pill" [class.terra-soft]="old(p)">{{ p.submittedAt | ago }}</span>
                      } @else {
                        <div>{{ p.reviewedAt | ago }}</div>
                        @if (p.reason) {
                          <div class="cell-sub">{{ p.reason }}</div>
                        }
                      }
                    </td>
                    <td class="text-end">
                      <a class="btn small" [class.light-green]="status() === 'PENDING'" [class.light]="status() !== 'PENDING'"
                        [routerLink]="['/verifications', p.id]">
                        {{ status() === 'PENDING' ? 'Examiner' : 'Voir' }}
                      </a>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else if (!loading()) {
          <div class="empty">
            {{ status() === 'PENDING' ? 'Aucun dossier en attente. Tout est à jour.' : 'Aucun dossier.' }}
          </div>
        }
      </section>
    </div>
  `,
})
export class VerificationQueuePage {
  private readonly api = inject(AdminApi);

  protected readonly tabs: { value: VerificationStatus; label: string }[] = [
    { value: 'PENDING', label: 'En attente' },
    { value: 'REJECTED', label: 'Refusés' },
    { value: 'APPROVED', label: 'Validés' },
  ];
  protected readonly status = signal<VerificationStatus>('PENDING');
  protected readonly q = signal('');
  protected readonly rows = signal<QueueItem[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  constructor() {
    reloadOnFilter(
      () => ({ status: this.status(), q: this.q() }),
      ({ status, q }) => this.load(status, q),
    );
    inject(LiveService).on(['verifications'], () => this.load(this.status(), this.q(), true));
  }

  /** Plus de 48 h d'attente : l'objectif de délai est dépassé. */
  protected old(p: QueueItem): boolean {
    return !!p.submittedAt && Date.now() - new Date(p.submittedAt).getTime() > 48 * 3600 * 1000;
  }

  private async load(status: VerificationStatus, q: string, quiet = false): Promise<void> {
    if (!quiet) this.loading.set(true);
    try {
      const rows = await this.api.verifications(status, q);
      if (status !== this.status() || q !== this.q()) return;
      this.rows.set(rows);
      this.error.set(null);
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.loading.set(false);
    }
  }

  /** Export de la liste affichée. */
  protected exportCsv(): void {
    downloadCsv(
      'verifications',
      ['Prestataire', 'Entreprise', 'Téléphone', 'Métiers', 'Rayon (km)', 'Pièces', 'Statut', 'Envoyé le', 'Décidé le', 'Motif'],
      this.rows().map((p) => [p.fullName, p.businessName, p.phone, p.trades, p.radiusKm, p.documentCount,
        badge('provider', p.status).label, csvDay(p.submittedAt), csvDay(p.reviewedAt), p.reason]),
    );
  }
}
