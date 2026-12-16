import { Component, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

import { AdminApi } from '../../core/admin-api';
import { errorMessage } from '../../core/auth';
import { ProviderRow, ProviderStatusFilter, TradeRow } from '../../core/models';
import { AgoPipe, InitialsPipe, RatingPipe } from '../../shared/format';
import { Icon } from '../../shared/icon';
import { BadgePipe } from '../../shared/labels';

/** Prestataires : onglets par statut, filtre par métier, recherche, export CSV de la liste affichée. */
@Component({
  selector: 'app-providers',
  imports: [FormsModule, AgoPipe, RatingPipe, BadgePipe, InitialsPipe, Icon],
  styles: `
    .trade-filter {
      min-width: 180px;
    }
    .rating {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-weight: 600;
      color: var(--ink);
    }
    .rating app-icon {
      color: var(--yellow);
    }
  `,
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Prestataires</h1>
          <p class="muted">Artisans et entreprises inscrits sur Baara.</p>
        </div>
        <button type="button" class="btn light" [disabled]="!rows().length" (click)="exportCsv()">
          <app-icon name="download" [size]="17" /> Exporter (CSV)
        </button>
      </div>
      @if (error()) {
        <div class="notice terra">{{ error() }}</div>
      }
      <section class="card flush">
        <div class="card-header">
          <input class="search" type="search" placeholder="Nom, téléphone ou entreprise" aria-label="Rechercher un prestataire"
            [ngModel]="q()" (ngModelChange)="q.set($event)" />
          <div class="card-toolbar">
            <select class="trade-filter" [ngModel]="tradeId()" (ngModelChange)="tradeId.set($event)" aria-label="Filtrer par métier">
              <option [ngValue]="null">Tous les métiers</option>
              @for (t of trades(); track t.id) {
                <option [ngValue]="t.id">{{ t.label }}</option>
              }
            </select>
            <div class="tabs" role="group" aria-label="Statut">
              @for (t of tabs; track t.label) {
                <button type="button" class="tab" [class.on]="status() === t.value" [attr.aria-pressed]="status() === t.value"
                  (click)="status.set(t.value)">{{ t.label }}</button>
              }
            </div>
          </div>
        </div>
        @if (rows().length) {
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Prestataire</th>
                  <th>Métiers</th>
                  <th>Note</th>
                  <th>Missions</th>
                  <th>Statut</th>
                  <th class="text-end">Dernière activité</th>
                </tr>
              </thead>
              <tbody>
                @for (p of rows(); track p.businessId) {
                  @let status = p.status | badge: 'provider';
                  <tr class="clickable" tabindex="0" (click)="open(p)" (keydown.enter)="open(p)">
                    <td>
                      <div class="cell-user">
                        <span class="avatar">{{ p.businessName | initials }}</span>
                        <span>
                          <div class="cell-main">{{ p.businessName }}</div>
                          <div class="cell-sub">{{ p.fullName }} · {{ p.phone }}</div>
                        </span>
                      </div>
                    </td>
                    <td>{{ p.trades || '—' }}</td>
                    <td>
                      <span class="rating"><app-icon name="star" [size]="14" fill="currentColor" /> {{ p.ratingAvg | rating }}</span>
                      @if (p.ratingCount) { <span class="cell-sub">({{ p.ratingCount }})</span> }
                    </td>
                    <td class="fw-bold">{{ p.completedMissions }}</td>
                    <td><span class="pill {{ status.tone }}">{{ status.label }}</span></td>
                    <td class="cell-sub text-end">{{ p.lastActivityAt | ago }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else if (!loading()) {
          <div class="empty">Aucun prestataire ne correspond.</div>
        }
      </section>
    </div>
  `,
})
export class ProvidersPage {
  private readonly api = inject(AdminApi);
  private readonly router = inject(Router);

  protected readonly tabs: { value: ProviderStatusFilter | null; label: string }[] = [
    { value: null, label: 'Tous' },
    { value: 'VERIFIED', label: 'Vérifiés' },
    { value: 'PENDING', label: 'En attente' },
    { value: 'SUSPENDED', label: 'Suspendus' },
  ];
  protected readonly status = signal<ProviderStatusFilter | null>(null);
  protected readonly tradeId = signal<number | null>(null);
  protected readonly q = signal('');
  protected readonly rows = signal<ProviderRow[]>([]);
  protected readonly trades = signal<TradeRow[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  constructor() {
    this.api.trades().then((t) => this.trades.set(t)).catch(() => undefined);
    effect((onCleanup) => {
      const filter = { status: this.status(), tradeId: this.tradeId(), q: this.q() };
      const timer = setTimeout(() => this.load(filter), filter.q ? 250 : 0);
      onCleanup(() => clearTimeout(timer));
    });
  }

  protected open(p: ProviderRow): void {
    this.router.navigate(['/providers', p.businessId]);
  }

  /** Export de la liste affichée, séparateur point-virgule pour Excel en français. */
  protected exportCsv(): void {
    const head = ['Entreprise', 'Nom', 'Téléphone', 'Métiers', 'Note', 'Avis', 'Missions', 'Statut', 'Inscrit le'];
    const lines = this.rows().map((p) =>
      [p.businessName, p.fullName ?? '', p.phone, p.trades ?? '', p.ratingAvg ?? '', p.ratingCount, p.completedMissions,
        p.status, p.createdAt.slice(0, 10)].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';'),
    );
    const blob = new Blob(['﻿' + [head.join(';'), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `prestataires-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  private async load(filter: { status: ProviderStatusFilter | null; tradeId: number | null; q: string }): Promise<void> {
    this.loading.set(true);
    try {
      this.rows.set(await this.api.providers(filter));
      this.error.set(null);
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.loading.set(false);
    }
  }
}
