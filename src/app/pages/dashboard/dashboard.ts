import { Component, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AdminApi } from '../../core/admin-api';
import { AuthService, errorMessage } from '../../core/auth';
import { Dashboard, Period } from '../../core/models';
import { AgoPipe, FcfaPipe, InitialsPipe, RatingPipe } from '../../shared/format';
import { Icon } from '../../shared/icon';
import { TrendChart } from './trend-chart';

/** Tableau de bord : chiffres de la période, choses à traiter, dernières demandes. */
@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, FcfaPipe, AgoPipe, RatingPipe, InitialsPipe, Icon, TrendChart],
  styleUrl: './dashboard.scss',
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Bonjour {{ firstName() }}</h1>
          <p class="muted">{{ today }} · Abidjan</p>
        </div>
        <div class="tabs" role="group" aria-label="Période">
          @for (p of periods; track p.value) {
            <button type="button" class="tab" [class.on]="period() === p.value" [attr.aria-pressed]="period() === p.value"
              (click)="period.set(p.value)">{{ p.label }}</button>
          }
        </div>
      </div>

      @if (error()) {
        <div class="notice terra">{{ error() }}</div>
      }

      @if (data(); as d) {
        <div class="grid-kpi">
          <div class="kpi terra">
            <span class="kpi-icon"><app-icon name="file" [size]="22" /></span>
            <span class="kpi-label">Demandes publiées</span>
            <strong>{{ d.kpis.requestsPublished }}</strong>
            <span class="small muted">dont {{ d.kpis.requestsWithoutOffer }} sans proposition</span>
          </div>
          <div class="kpi green">
            <span class="kpi-icon"><app-icon name="check-circle" [size]="22" /></span>
            <span class="kpi-label">Missions terminées</span>
            <strong>{{ d.kpis.missionsCompleted }}</strong>
            <span class="small muted">note moyenne {{ d.kpis.averageRating | rating }}</span>
          </div>
          <div class="kpi">
            <span class="kpi-icon yellow"><app-icon name="wallet" [size]="22" /></span>
            <span class="kpi-label">Volume payé</span>
            <strong>{{ d.kpis.volumePaidFcfa | fcfa }}</strong>
            <span class="small muted">espèces, déclaré par les clients</span>
          </div>
          <div class="kpi">
            <span class="kpi-icon terra"><app-icon name="user-plus" [size]="22" /></span>
            <span class="kpi-label">Nouveaux inscrits</span>
            <strong>{{ d.kpis.newAccounts }}</strong>
            <span class="small muted">dont {{ d.kpis.newProviders }} prestataires</span>
          </div>
        </div>

        <app-trend-chart />

        <div class="grid">
          <section class="card flush">
            <div class="card-header">
              <div class="card-title">
                <h2>À traiter</h2>
                <span class="muted">Les files de l’équipe, à garder à zéro</span>
              </div>
            </div>
            <div class="card-body">
              <a class="todo" routerLink="/verifications">
                <span class="n yellow"><app-icon name="shield" [size]="22" /></span>
                <span class="grow">
                  <strong>Prestataires à vérifier</strong>
                  <span class="small muted">
                    @if (d.todo.oldestPendingSince) {
                      Le plus ancien attend depuis {{ d.todo.oldestPendingSince | ago }}
                    } @else {
                      Aucun dossier en attente
                    }
                  </span>
                </span>
                <span class="value">{{ d.todo.pendingVerifications }}</span>
                <app-icon class="go" name="chevron-right" [size]="18" />
              </a>
              <a class="todo" routerLink="/reports">
                <span class="n terra"><app-icon name="flag" [size]="22" /></span>
                <span class="grow">
                  <strong>Signalements ouverts</strong>
                  <span class="small muted">
                    @if (d.todo.oldestOpenReportSince) {
                      Le plus ancien attend depuis {{ d.todo.oldestOpenReportSince | ago }}
                    } @else {
                      Aucun signalement en attente
                    }
                  </span>
                </span>
                <span class="value">{{ d.todo.openReports ?? 0 }}</span>
                <app-icon class="go" name="chevron-right" [size]="18" />
              </a>
              <a class="todo" routerLink="/support">
                <span class="n green"><app-icon name="help" [size]="22" /></span>
                <span class="grow">
                  <strong>Demandes d’aide à répondre</strong>
                  <span class="small muted">
                    @if (d.todo.oldestWaitingTicketSince) {
                      La plus ancienne attend depuis {{ d.todo.oldestWaitingTicketSince | ago }}
                    } @else {
                      Aucune demande en attente
                    }
                  </span>
                </span>
                <span class="value">{{ d.todo.waitingTickets ?? 0 }}</span>
                <app-icon class="go" name="chevron-right" [size]="18" />
              </a>
              <a class="todo" routerLink="/requests" [queryParams]="{ stage: 'OPEN' }">
                <span class="n green"><app-icon name="clock" [size]="22" /></span>
                <span class="grow">
                  <strong>Demandes sans proposition depuis 24 h</strong>
                  <span class="small muted">À relancer auprès des prestataires</span>
                </span>
                <span class="value">{{ d.todo.staleRequests }}</span>
                <app-icon class="go" name="chevron-right" [size]="18" />
              </a>
            </div>
          </section>
          <section class="card flush">
            <div class="card-header">
              <div class="card-title">
                <h2>Dernières demandes</h2>
                <span class="muted">Publiées par les clients</span>
              </div>
              <a class="btn small light" routerLink="/requests">Tout voir</a>
            </div>
            <div class="card-body tight">
              @for (r of d.recentRequests; track r.id) {
                <a class="list-line" [routerLink]="['/requests', r.id]">
                  <span class="avatar terra">{{ r.trade | initials }}</span>
                  <span class="grow">
                    <strong>{{ r.title }}</strong>
                    <span class="small muted">{{ r.trade }} · {{ r.district }} · {{ r.clientName || '—' }}</span>
                  </span>
                  <span class="small muted">{{ r.createdAt | ago }}</span>
                </a>
              } @empty {
                <p class="muted empty">Aucune demande pour l’instant.</p>
              }
            </div>
          </section>
        </div>
      } @else if (!error()) {
        <div class="card empty">Chargement…</div>
      }
    </div>
  `,
})
export class DashboardPage {
  private readonly api = inject(AdminApi);
  private readonly auth = inject(AuthService);

  protected readonly periods: { value: Period; label: string }[] = [
    { value: 'TODAY', label: 'Aujourd’hui' },
    { value: 'WEEK', label: '7 jours' },
    { value: 'MONTH', label: '30 jours' },
  ];
  protected readonly today = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
    .format(new Date())
    .replace(/^./, (c) => c.toUpperCase());
  protected readonly period = signal<Period>('TODAY');
  protected readonly data = signal<Dashboard | null>(null);
  protected readonly error = signal<string | null>(null);

  protected firstName(): string {
    return (this.auth.staff()?.fullName ?? '').split(' ')[0];
  }

  constructor() {
    effect(() => {
      const period = this.period();
      this.api
        .dashboard(period)
        .then((d) => {
          this.data.set(d);
          this.error.set(null);
        })
        .catch((e) => this.error.set(errorMessage(e)));
    });
  }
}
