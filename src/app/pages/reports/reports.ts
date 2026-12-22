import { Component, computed, effect, inject, signal } from '@angular/core';
import { Router } from '@angular/router';

import { AdminApi } from '../../core/admin-api';
import { errorMessage } from '../../core/auth';
import { LiveService } from '../../core/live';
import { ReportRow, ReportStatus, ReportTargetType } from '../../core/models';
import { AgoPipe, DayTimePipe } from '../../shared/format';
import { badge, BadgePipe, REPORT_REASONS, REPORT_TARGETS } from '../../shared/labels';
import { Icon } from '../../shared/icon';
import { csvDay, downloadCsv } from '../../shared/csv';
import { ToolbarActions } from '../../shared/toolbar';

/** Signalements envoyés depuis l'app : ouverts (les plus anciens d'abord), résolus, classés sans suite. */
@Component({
  selector: 'app-reports',
  imports: [AgoPipe, DayTimePipe, BadgePipe, Icon, ToolbarActions],
  template: `
    <div class="page">
      <p class="page-intro">Les plus anciens en premier. Traiter un signalement clôt aussi les autres ouverts sur la même cible.</p>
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
          <div class="card-title">
            @if (!loading() && !error()) {
              <h2 role="status">
                {{ capped() ? 'Plus de ' + (limit - 1) : total() }}
                signalement{{ total() > 1 ? 's' : '' }} {{ statusWord() }}{{ total() > 1 ? 's' : '' }}{{ suffix() }}
              </h2>
              <span class="muted">
                @if (targetType(); as type) { {{ targets[type] }} }
                @else { Toutes les cibles }
                @if (capped()) { · les {{ limit }} premiers sont affichés }
              </span>
            } @else {
              <h2>Signalements</h2>
            }
          </div>
          <div class="card-toolbar">
            <div class="tabs" role="group" aria-label="Type de cible">
              @for (t of types; track t.label) {
                <button type="button" class="tab" [class.on]="targetType() === t.value" [attr.aria-pressed]="targetType() === t.value"
                  (click)="targetType.set(t.value)">{{ t.label }}</button>
              }
            </div>
            <div class="tabs" role="group" aria-label="Statut des signalements">
              @for (t of statuses; track t.value) {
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
                  <th>Cible</th>
                  <th>Motif</th>
                  <th>Signalé par</th>
                  <th>{{ status() === 'OPEN' ? 'Envoyé' : 'Traité' }}</th>
                  <th class="text-end">Action</th>
                </tr>
              </thead>
              <tbody>
                @for (r of rows(); track r.id) {
                  <tr class="clickable" (click)="open(r)">
                    <td>
                      <div class="cell-user">
                        <span class="avatar terra"><app-icon name="flag" [size]="18" /></span>
                        <span>
                          <div class="cell-main">{{ r.targetLabel || 'Cible introuvable' }}</div>
                          <div class="cell-sub">
                            {{ targets[r.targetType] || r.targetType }} n° {{ r.targetId }}
                            @if (r.openOnTarget > 1) {
                              · <span class="pill terra-soft">{{ r.openOnTarget }} signalements ouverts</span>
                            }
                          </div>
                        </span>
                      </div>
                    </td>
                    <td>
                      <div class="cell-main">{{ reasons[r.reason] || r.reason }}</div>
                      @if (r.details) {
                        <div class="cell-sub">{{ r.details }}</div>
                      }
                    </td>
                    <td>{{ r.reporterName || 'Sans nom' }}</td>
                    <td>
                      @if (status() === 'OPEN') {
                        <span class="pill" [class.terra-soft]="old(r)">{{ r.createdAt | ago }}</span>
                      } @else {
                        @let b = r.status | badge: 'report';
                        <span class="pill {{ b.tone }}">{{ b.label }}</span>
                        <div class="cell-sub">{{ r.resolvedAt | dayTime }}</div>
                      }
                    </td>
                    <td class="text-end">
                      <button type="button" class="btn small" [class.light-green]="status() === 'OPEN'" [class.light]="status() !== 'OPEN'"
                        (click)="open(r); $event.stopPropagation()">
                        {{ status() === 'OPEN' ? 'Examiner' : 'Voir' }}
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else if (!loading()) {
          <div class="empty">
            {{ status() === 'OPEN' ? 'Aucun signalement ouvert. Tout est à jour.' : 'Aucun signalement.' }}
          </div>
        }
      </section>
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
    inject(LiveService).on(['reports'], () => this.load(this.status(), this.targetType(), true));
  }

  /** Plus de 48 h sans réponse : comme pour les vérifications, l'objectif de délai est dépassé. */
  protected old(r: ReportRow): boolean {
    return Date.now() - new Date(r.createdAt).getTime() > 48 * 3600 * 1000;
  }

  protected open(r: ReportRow): void {
    this.router.navigate(['/reports', r.id]);
  }

  private async load(status: ReportStatus, targetType: ReportTargetType | null, quiet = false): Promise<void> {
    if (!quiet) this.loading.set(true);
    try {
      const rows = await this.api.reports({ status, targetType });
      if (status !== this.status() || targetType !== this.targetType()) return;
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
      'signalements',
      ['Cible', 'Type', 'N°', 'Motif', 'Précision', 'Signalé par', 'Ouverts sur la cible', 'Statut', 'Envoyé le', 'Traité le'],
      this.rows().map((r) => [r.targetLabel, REPORT_TARGETS[r.targetType] ?? r.targetType, r.targetId,
        REPORT_REASONS[r.reason] ?? r.reason, r.details, r.reporterName, r.openOnTarget, badge('report', r.status).label,
        csvDay(r.createdAt), csvDay(r.resolvedAt)]),
    );
  }
}
