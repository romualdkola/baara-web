import { Component, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { AdminApi } from '../../core/admin-api';
import { errorMessage } from '../../core/auth';
import { LiveService } from '../../core/live';
import { RequestRow, Stage } from '../../core/models';
import { RequestTable } from '../../shared/request-table';
import { csvDay, downloadCsv } from '../../shared/csv';
import { Icon } from '../../shared/icon';
import { badge } from '../../shared/labels';
import { ToolbarActions } from '../../shared/toolbar';

/** Demandes et missions de toute la plateforme, par étape, avec recherche par référence, client ou prestataire. */
@Component({
  selector: 'app-requests',
  imports: [FormsModule, RequestTable, Icon, ToolbarActions],
  template: `
    <div class="page">
      <p class="page-intro">Toutes les demandes de la plateforme, de la publication au paiement.</p>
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
          <input class="search" type="search" placeholder="Référence (BA-0412), titre, client, prestataire"
            aria-label="Rechercher une demande" [ngModel]="q()" (ngModelChange)="q.set($event)" />
          <div class="tabs" role="group" aria-label="Étape">
            @for (s of stages; track s.label) {
              <button type="button" class="tab" [class.on]="current() === s.value" [attr.aria-pressed]="current() === s.value"
                (click)="current.set(s.value)">{{ s.label }}</button>
            }
          </div>
        </div>
        <app-request-table [rows]="rows()" [emptyText]="loading() ? 'Chargement…' : 'Aucune demande ne correspond.'" />
      </section>
    </div>
  `,
})
export class RequestsPage {
  private readonly api = inject(AdminApi);

  /** Étape demandée par un lien (?stage=OPEN), par exemple depuis le tableau de bord. */
  readonly stage = input<string | undefined>();
  /** Recherche lancée depuis la barre du haut (?search=BA-0412). */
  readonly search = input<string | undefined>();

  protected readonly stages: { value: Stage | null; label: string }[] = [
    { value: null, label: 'Toutes' },
    { value: 'OPEN', label: 'Ouvertes' },
    { value: 'IN_PROGRESS', label: 'En cours' },
    { value: 'DONE', label: 'Terminées' },
    { value: 'CANCELLED', label: 'Annulées' },
    { value: 'DISPUTED', label: 'Litiges' },
  ];
  protected readonly current = signal<Stage | null>(null);
  protected readonly q = signal('');
  protected readonly rows = signal<RequestRow[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  constructor() {
    effect(() => {
      const fromLink = this.stages.find((s) => s.value === this.stage())?.value;
      if (fromLink) this.current.set(fromLink);
    });
    effect(() => {
      const search = this.search();
      if (search) {
        this.current.set(null);
        this.q.set(search);
      }
    });
    effect((onCleanup) => {
      const filter = { stage: this.current(), q: this.q() };
      const timer = setTimeout(() => this.load(filter), filter.q ? 250 : 0);
      onCleanup(() => clearTimeout(timer));
    });
    inject(LiveService).on(['requests'], () => this.load({ stage: this.current(), q: this.q() }, true));
  }

  private async load(filter: { stage: Stage | null; q: string }, quiet = false): Promise<void> {
    if (!quiet) this.loading.set(true);
    try {
      const rows = await this.api.requests(filter);
      // Filtre changé pendant l'appel : sa propre lecture arrive
      if (filter.stage !== this.current() || filter.q !== this.q()) return;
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
      'demandes',
      ['Référence', 'Demande', 'Métier', 'Quartier', 'Urgent', 'Client', 'Prestataire', 'Montant (FCFA)', 'Propositions', 'Statut', 'Créée le'],
      this.rows().map((r) => [r.ref, r.title, r.trade, r.district, r.urgent, r.clientName, r.businessName, r.amountFcfa,
        r.proposalCount, badge('request', r.status).label, csvDay(r.createdAt)]),
    );
  }
}
