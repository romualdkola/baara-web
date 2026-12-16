import { Component, computed, effect, inject, signal } from '@angular/core';
import { Router } from '@angular/router';

import { AdminApi } from '../../core/admin-api';
import { errorMessage } from '../../core/auth';
import { ReportRow, ReportStatus, ReportTargetType } from '../../core/models';
import { AgoPipe, DayTimePipe } from '../../shared/format';
import { BadgePipe, REPORT_REASONS, REPORT_TARGETS } from '../../shared/labels';

/** Signalements envoyés depuis l'app : ouverts (les plus anciens d'abord), résolus, classés sans suite. */
@Component({
  selector: 'app-reports',
  imports: [AgoPipe, DayTimePipe, BadgePipe],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Signalements</h1>
          <p class="muted">Les plus anciens en premier. Traiter un signalement clôt aussi les autres ouverts sur la même cible.</p>
        </div>
      </div>
      <div class="row">
        <div class="tabs" role="group" aria-label="Statut des signalements">
          @for (t of statuses; track t.value) {
            <button type="button" class="tab" [class.on]="status() === t.value" [attr.aria-pressed]="status() === t.value"
              (click)="status.set(t.value)">{{ t.label }}</button>
          }
        </div>
        <span class="spacer"></span>
        <div class="tabs" role="group" aria-label="Type de cible">
          @for (t of types; track t.label) {
            <button type="button" class="tab" [class.on]="targetType() === t.value" [attr.aria-pressed]="targetType() === t.value"
              (click)="targetType.set(t.value)">{{ t.label }}</button>
          }
        </div>
      </div>

      @if (error()) {
        <div class="notice terra" role="alert">{{ error() }}</div>
      }

      @if (!loading() && !error()) {
        <p class="small muted" style="margin: 0" role="status">
          <strong>{{ capped() ? 'Plus de ' + (limit - 1) : total() }}</strong>
          signalement{{ total() > 1 ? 's' : '' }} {{ statusWord() }}{{ total() > 1 ? 's' : '' }}{{ suffix() }}
          @if (targetType(); as type) { · {{ targets[type] }} }
          @if (capped()) { · les {{ limit }} premiers sont affichés }
        </p>
      }

      @if (rows().length) {
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Cible</th>
                <th>Motif</th>
                <th>Signalé par</th>
                <th>{{ status() === 'OPEN' ? 'Envoyé' : 'Traité' }}</th>
                <th><span class="visually-hidden">Action</span></th>
              </tr>
            </thead>
            <tbody>
              @for (r of rows(); track r.id) {
                <tr class="clickable" (click)="open(r)">
                  <td>
                    <div class="cell-main">{{ r.targetLabel || 'Cible introuvable' }}</div>
                    <div class="cell-sub">
                      {{ targets[r.targetType] || r.targetType }} n° {{ r.targetId }}
                      @if (r.openOnTarget > 1) {
                        · <span class="pill terra-soft">{{ r.openOnTarget }} signalements ouverts</span>
                      }
                    </div>
                  </td>
                  <td>
                    <div>{{ reasons[r.reason] || r.reason }}</div>
                    @if (r.details) {
                      <div class="cell-sub">{{ r.details }}</div>
                    }
                  </td>
                  <td>{{ r.reporterName || 'Sans nom' }}</td>
                  <td>
                    @if (status() === 'OPEN') {
                      <span [style.color]="old(r) ? 'var(--terra-dark)' : null" style="font-weight: 600">{{ r.createdAt | ago }}</span>
                    } @else {
                      @let b = r.status | badge: 'report';
                      <span class="pill {{ b.tone }}">{{ b.label }}</span>
                      <div class="cell-sub">{{ r.resolvedAt | dayTime }}</div>
                    }
                  </td>
                  <td style="text-align: right">
                    <button type="button" class="btn small green" (click)="open(r); $event.stopPropagation()">
                      {{ status() === 'OPEN' ? 'Examiner' : 'Voir' }}
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      } @else if (!loading()) {
        <div class="card empty">
          {{ status() === 'OPEN' ? 'Aucun signalement ouvert. Tout est à jour.' : 'Aucun signalement.' }}
        </div>
      }
    </div>
  `,
})
export class ReportsPage {
  private readonly api = inject(AdminApi);
  private readonly router = inject(Router);

  protected readonly targets = REPORT_TARGETS;
  protected readonly reasons = REPORT_REASONS;
  protected readonly statuses: { value: ReportStatus; label: string }[] = [
    { value: 'OPEN', label: 'Ouverts' },
    { value: 'RESOLVED', label: 'Résolus' },
    { value: 'DISMISSED', label: 'Classés' },
  ];
  protected readonly types: { value: ReportTargetType | null; label: string }[] = [
    { value: null, label: 'Tout' },
    ...(Object.entries(REPORT_TARGETS) as [ReportTargetType, string][]).map(([value, label]) => ({ value, label })),
  ];

  protected readonly status = signal<ReportStatus>('OPEN');
  protected readonly targetType = signal<ReportTargetType | null>(null);
  protected readonly rows = signal<ReportRow[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  /** L'API renvoie 300 signalements au plus par file. */
  protected readonly limit = 300;
  protected readonly total = computed(() => this.rows().length);
  protected readonly capped = computed(() => this.total() >= this.limit);
  protected readonly statusWord = computed(() =>
    ({ OPEN: 'ouvert', RESOLVED: 'résolu', DISMISSED: 'classé' })[this.status()],
  );
  protected readonly suffix = computed(() => (this.status() === 'DISMISSED' ? ' sans suite' : ''));

  constructor() {
    effect(() => {
      this.load(this.status(), this.targetType());
    });
  }

  /** Plus de 48 h sans réponse : comme pour les vérifications, l'objectif de délai est dépassé. */
  protected old(r: ReportRow): boolean {
    return Date.now() - new Date(r.createdAt).getTime() > 48 * 3600 * 1000;
  }

  protected open(r: ReportRow): void {
    this.router.navigate(['/reports', r.id]);
  }

  private async load(status: ReportStatus, targetType: ReportTargetType | null): Promise<void> {
    this.loading.set(true);
    try {
      this.rows.set(await this.api.reports({ status, targetType }));
      this.error.set(null);
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.loading.set(false);
    }
  }
}
