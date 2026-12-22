import { Component, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { AdminApi } from '../../core/admin-api';
import { errorMessage } from '../../core/auth';
import { AccountStatus, ClientDetail, ClientRow } from '../../core/models';
import { AccountActions } from '../../shared/account-actions';
import { DayPipe, FcfaPipe, InitialsPipe, PhonePipe } from '../../shared/format';
import { HistoryList } from '../../shared/history-list';
import { badge, BadgePipe } from '../../shared/labels';
import { RequestTable } from '../../shared/request-table';
import { Icon } from '../../shared/icon';
import { csvDay, downloadCsv } from '../../shared/csv';
import { ToolbarActions } from '../../shared/toolbar';

/**
 * Clients : liste à gauche, fiche du client choisi à droite (chiffres, demandes, historique, actions).
 * /clients?id=… ouvre directement la fiche d'un compte (lien depuis un signalement).
 */
@Component({
  selector: 'app-clients',
  imports: [PhonePipe, FormsModule, RouterLink, AccountActions, HistoryList, RequestTable, BadgePipe, DayPipe, FcfaPipe, InitialsPipe, Icon, ToolbarActions],
  styleUrl: './clients.scss',
  template: `
    <div class="page">
      <p class="page-intro">Les comptes de l’app : demandes, statut, suppression programmée.</p>
      <ng-template appToolbar>
        <button type="button" class="btn light" [disabled]="!rows().length" (click)="exportCsv()">
          <app-icon name="download" [size]="17" /> Exporter (CSV)
        </button>
      </ng-template>

      @if (error()) {
        <div class="notice terra" role="alert">{{ error() }}</div>
      }

      <div class="split">
        <section class="card flush list-card">
          <div class="card-header">
            <input class="search" type="search" placeholder="Nom ou téléphone" aria-label="Rechercher un client"
              [ngModel]="q()" (ngModelChange)="q.set($event)" />
            <div class="tabs" role="group" aria-label="Statut">
              @for (t of tabs; track t.label) {
                <button type="button" class="tab" [class.on]="status() === t.value" [attr.aria-pressed]="status() === t.value"
                  (click)="status.set(t.value)">{{ t.label }}</button>
              }
            </div>
          </div>
          <div class="list" role="list">
            @for (c of rows(); track c.id) {
              @let s = c.status | badge: 'account';
              <button type="button" role="listitem" class="client" [class.on]="selectedId() === c.id"
                [attr.aria-current]="selectedId() === c.id" (click)="select(c.id)">
                <span class="avatar">{{ c.fullName | initials }}</span>
                <span class="grow">
                  <strong>{{ c.fullName || 'Sans nom' }}</strong>
                  <span class="small muted">{{ c.phone | phone }} · {{ c.requestCount }} demande{{ c.requestCount > 1 ? 's' : '' }}</span>
                </span>
                @if (c.deletionScheduledAt && c.status !== 'DELETED') {
                  <span class="pill yellow-soft" [title]="'Suppression programmée le ' + (c.deletionScheduledAt | day)">À supprimer</span>
                } @else {
                  <span class="pill {{ s.tone }}">{{ s.label }}</span>
                }
              </button>
            } @empty {
              <p class="muted empty">{{ loading() ? 'Chargement…' : 'Aucun client ne correspond.' }}</p>
            }
          </div>
        </section>

        <div class="detail">
          @if (detail(); as d) {
            @let ds = d.status | badge: 'account';
            <section class="card">
              <div class="profile">
                <span class="avatar big">{{ d.fullName | initials }}</span>
                <div class="grow">
                  <div class="row">
                    <h2>{{ d.fullName || 'Sans nom' }}</h2>
                    <span class="pill {{ ds.tone }}">{{ ds.label }}</span>
                  </div>
                  <div class="row small muted facts">
                    <span><app-icon name="phone" [size]="14" /> {{ d.phone | phone }}</span>
                    <span><app-icon name="calendar" [size]="14" /> inscrit le {{ d.createdAt | day }}</span>
                  </div>
                  <div class="stat-boxes">
                    <div class="stat-box"><strong>{{ d.stats.requests }}</strong><span>demandes</span></div>
                    <div class="stat-box"><strong>{{ d.stats.done }}</strong><span>terminées</span></div>
                    <div class="stat-box"><strong>{{ d.stats.cancelled }}</strong><span>annulées</span></div>
                    <div class="stat-box"><strong>{{ d.stats.volumePaidFcfa | fcfa }}</strong><span>payés</span></div>
                  </div>
                </div>
              </div>
              @if (d.provider && d.businessId) {
                <div class="notice green">Aussi prestataire : <a [routerLink]="['/providers', d.businessId]">voir sa fiche</a></div>
              }
              @if (d.status === 'SUSPENDED') {
                <div class="notice terra">Compte suspendu : ce client ne peut plus utiliser l’app.</div>
              }
              @if (d.status === 'DELETED') {
                <div class="notice">
                  Compte supprimé à la demande de son titulaire@if (d.deletion?.deletedAt) { le {{ d.deletion?.deletedAt | day }} } :
                  ses données personnelles sont anonymisées.
                </div>
              } @else if (d.deletion?.scheduledAt) {
                <div class="notice" role="status">
                  <strong>Suppression programmée le {{ d.deletion?.scheduledAt | day }}</strong>,
                  demandée par le titulaire @if (d.deletion?.requestedAt) { le {{ d.deletion?.requestedAt | day }} }.
                  Il peut encore l’annuler en se reconnectant à l’app.
                  @if (d.deletion?.reason) {
                    <div>Raison donnée : « {{ d.deletion?.reason }} »</div>
                  }
                </div>
              }
              <hr class="separator" />
              <app-account-actions [accountId]="d.id" [status]="d.status" [subject]="d.fullName || 'Ce client'"
                (changed)="refresh()" />
            </section>
            <section class="card flush">
              <div class="card-header">
                <div class="card-title">
                  <h3>Demandes</h3>
                  <span class="muted">{{ d.requests.length }} demande{{ d.requests.length > 1 ? 's' : '' }}</span>
                </div>
              </div>
              <app-request-table [rows]="d.requests" [hideClient]="true" emptyText="Aucune demande pour l’instant." />
            </section>
            <section class="card flush">
              <div class="card-header"><div class="card-title"><h3>Historique</h3></div></div>
              <div class="card-body tight">
                <app-history-list [entries]="d.history" />
              </div>
            </section>
          } @else if (rows().length) {
            <div class="card empty">
              <app-icon name="user" [size]="32" />
              Choisissez un client dans la liste.
            </div>
          }
        </div>
      </div>
    </div>
  `,
})
export class ClientsPage {
  private readonly api = inject(AdminApi);

  /** Compte à ouvrir d'office (paramètre ?id=). */
  readonly id = input<string>();

  protected readonly tabs: { value: AccountStatus | null; label: string }[] = [
    { value: null, label: 'Tous' },
    { value: 'ACTIVE', label: 'Actifs' },
    { value: 'SUSPENDED', label: 'Suspendus' },
  ];
  protected readonly status = signal<AccountStatus | null>(null);
  protected readonly q = signal('');
  protected readonly rows = signal<ClientRow[]>([]);
  protected readonly selectedId = signal<number | null>(null);
  protected readonly detail = signal<ClientDetail | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  constructor() {
    effect(() => {
      const id = Number(this.id());
      if (id) untracked(() => this.select(id));
    });
    effect((onCleanup) => {
      const filter = { status: this.status(), q: this.q() };
      const timer = setTimeout(() => this.load(filter), filter.q ? 250 : 0);
      onCleanup(() => clearTimeout(timer));
    });
  }

  protected async select(id: number): Promise<void> {
    this.selectedId.set(id);
    try {
      this.detail.set(await this.api.client(id));
      this.error.set(null);
    } catch (e) {
      this.error.set(errorMessage(e));
    }
  }

  /** Après une action : la fiche et son statut dans la liste. */
  protected async refresh(): Promise<void> {
    const id = this.selectedId();
    if (id === null) return;
    await this.select(id);
    const d = this.detail();
    if (d) this.rows.update((rows) => rows.map((r) => (r.id === d.id ? { ...r, status: d.status } : r)));
  }

  private async load(filter: { status: AccountStatus | null; q: string }): Promise<void> {
    this.loading.set(true);
    try {
      const rows = await this.api.clients(filter);
      this.rows.set(rows);
      this.error.set(null);
      // Premier client choisi d'office, pour ne pas laisser la fiche vide
      // (sauf le compte ouvert par lien, qui peut être hors de la liste filtrée)
      const selected = this.selectedId();
      const linked = selected !== null && selected === Number(this.id());
      if (rows.length && !linked && !rows.some((r) => r.id === selected)) await this.select(rows[0].id);
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.loading.set(false);
    }
  }

  /** Export de la liste affichée. */
  protected exportCsv(): void {
    downloadCsv(
      'clients',
      ['Nom', 'Téléphone', 'Statut', 'Aussi prestataire', 'Demandes', 'Dernière demande', 'Inscrit le', 'Suppression programmée'],
      this.rows().map((c) => [c.fullName, c.phone, badge('account', c.status).label, c.provider, c.requestCount,
        csvDay(c.lastRequestAt), csvDay(c.createdAt), csvDay(c.deletionScheduledAt)]),
    );
  }
}
