import { Component, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AdminApi } from '../../core/admin-api';
import { AuthService, errorMessage } from '../../core/auth';
import { LiveService } from '../../core/live';
import { Dashboard, Period } from '../../core/models';
import { AgoPipe } from '../../shared/format';
import { Icon } from '../../shared/icon';
import { ToolbarActions } from '../../shared/toolbar';
import { StatsWidget } from './stats-widget';
import { TrendChart } from './trend-chart';

/** Tableau de bord : chiffres de la période, choses à traiter, dernières demandes. */
@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, AgoPipe, Icon, StatsWidget, TrendChart, ToolbarActions],
  styleUrl: './dashboard.scss',
  template: `
    <div class="page">
      <p class="page-intro">Bonjour {{ firstName() }} · {{ today }} · Abidjan</p>
      <ng-template appToolbar>
        <div class="tabs" role="group" aria-label="Période">
          @for (p of periods; track p.value) {
            <button type="button" class="tab" [class.on]="period() === p.value" [attr.aria-pressed]="period() === p.value"
              (click)="period.set(p.value)">{{ p.label }}</button>
          }
        </div>
      </ng-template>

      @if (error()) {
        <div class="notice terra" role="alert">{{ error() }}</div>
      }

      @if (data(); as d) {
        <div class="board">
          <app-stats-widget [kpis]="d.kpis" />
          <section class="card flush">
            <div class="card-header">
              <div class="card-title">
                <h2>Dernières demandes</h2>
                <span class="muted">Publiées par les clients</span>
              </div>
              <a class="btn small light" routerLink="/requests">Tout voir</a>
            </div>
            <div class="card-body timeline">
              @for (r of d.recentRequests; track r.id) {
                <a class="event" [routerLink]="['/requests', r.id]">
                  <span class="when">{{ r.createdAt | ago }}</span>
                  <span [class]="'bullet ' + tones[$index % tones.length]" aria-hidden="true"></span>
                  <span class="grow">
                    <strong>{{ r.title }}</strong>
                    <span class="small muted">{{ r.trade }} · {{ r.district }} · {{ r.clientName || '—' }}</span>
                  </span>
                </a>
              } @empty {
                <p class="muted empty">Aucune demande pour l’instant.</p>
              }
            </div>
          </section>
          <section class="card flush">
            <div class="card-header">
              <div class="card-title">
                <h2>À traiter</h2>
                <span class="muted">Les files de l’équipe, à garder à zéro</span>
              </div>
            </div>
            <div class="card-body">
              <a class="todo yellow" routerLink="/verifications">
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
              <a class="todo terra" routerLink="/reports">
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
              <a class="todo green" routerLink="/support">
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
              <a class="todo green" routerLink="/payments">
                <span class="n green"><app-icon name="wallet" [size]="22" /></span>
                <span class="grow">
                  <strong>Paiements de plans à vérifier</strong>
                  <span class="small muted">Déclarés par les artisans depuis l’app</span>
                </span>
                <span class="value">{{ d.todo.declaredPayments ?? 0 }}</span>
                <app-icon class="go" name="chevron-right" [size]="18" />
              </a>
              <a class="todo ink" routerLink="/requests" [queryParams]="{ stage: 'OPEN' }">
                <span class="n ink"><app-icon name="clock" [size]="22" /></span>
                <span class="grow">
                  <strong>Demandes sans proposition depuis 24 h</strong>
                  <span class="small muted">À relancer auprès des prestataires</span>
                </span>
                <span class="value">{{ d.todo.staleRequests }}</span>
                <app-icon class="go" name="chevron-right" [size]="18" />
              </a>
            </div>
          </section>
        </div>

        <app-trend-chart />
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
  protected readonly tones = ['terra', 'green', 'yellow'];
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
    effect(() => this.load(this.period()));
    inject(LiveService).on(['requests', 'verifications', 'reports', 'support', 'payments'], () => this.load(this.period()));
  }

  private load(period: Period): void {
    this.api
      .dashboard(period)
      .then((d) => {
        if (period !== this.period()) return;
        this.data.set(d);
        this.error.set(null);
      })
      .catch((e) => this.error.set(errorMessage(e)));
  }
}
