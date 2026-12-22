import { Component, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

import { AdminApi } from '../../core/admin-api';
import { errorMessage } from '../../core/auth';
import { LiveService } from '../../core/live';
import { QueueItem, VerificationStatus } from '../../core/models';
import { AgoPipe, InitialsPipe, PhonePipe } from '../../shared/format';
import { csvDay, downloadCsv } from '../../shared/csv';
import { Icon } from '../../shared/icon';
import { badge } from '../../shared/labels';
import { ToolbarActions } from '../../shared/toolbar';

/** File de vérification : dossiers en attente (les plus anciens d'abord), refusés, validés. */
@Component({
  selector: 'app-verification-queue',
  imports: [PhonePipe, FormsModule, AgoPipe, InitialsPipe, Icon, ToolbarActions],
  template: `
    <div class="page">
      <p class="page-intro">Les dossiers les plus anciens en premier. Objectif : réponse sous 48 h.</p>
      <ng-template appToolbar>
        <button type="button" class="btn light" [disabled]="!rows().length" (click)="exportCsv()">
          <app-icon name="download" [size]="17" /> Exporter (CSV)
        </button>
      </ng-template>

      @if (error()) {
        <div class="notice terra">{{ error() }}</div>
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
                  <tr class="clickable" (click)="open(p)">
                    <td>
                      <div class="cell-user">
                        <span class="avatar">{{ p.fullName || p.businessName | initials }}</span>
                        <span>
                          <div class="cell-main">{{ p.fullName || p.businessName }}</div>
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
                      <button type="button" class="btn small" [class.light-green]="status() === 'PENDING'" [class.light]="status() !== 'PENDING'"
                        (click)="open(p); $event.stopPropagation()">
                        {{ status() === 'PENDING' ? 'Examiner' : 'Voir' }}
                      </button>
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
  private readonly router = inject(Router);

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
    effect((onCleanup) => {
      const status = this.status();
      const q = this.q();
      // Petite attente pendant la frappe, pour ne pas interroger l'API à chaque lettre
      const timer = setTimeout(() => this.load(status, q), q ? 250 : 0);
      onCleanup(() => clearTimeout(timer));
    });
    inject(LiveService).on(['verifications'], () => this.load(this.status(), this.q(), true));
  }

  /** Plus de 48 h d'attente : l'objectif de délai est dépassé. */
  protected old(p: QueueItem): boolean {
    return !!p.submittedAt && Date.now() - new Date(p.submittedAt).getTime() > 48 * 3600 * 1000;
  }

  protected open(p: QueueItem): void {
    this.router.navigate(['/verifications', p.id]);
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
