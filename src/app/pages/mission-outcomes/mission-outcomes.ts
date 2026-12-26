import { Component, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AdminApi } from '../../core/admin-api';
import { errorMessage } from '../../core/auth';
import { MissionOutcomeRow } from '../../core/models';
import { downloadCsv } from '../../shared/csv';
import { InitialsPipe } from '../../shared/format';
import { Icon } from '../../shared/icon';
import { RowLink } from '../../shared/row-link';
import { ToolbarActions } from '../../shared/toolbar';

/** En dessous de ce nombre de missions closes, une ou deux annulations ne disent rien d'un artisan. */
const MIN_ENDED_TO_JUDGE = 3;

/** Missions qui n'ont pas abouti sans que l'équipe y soit pour rien : annulées par l'artisan ou le client, ou restées sans suite. */
function fellThrough(row: MissionOutcomeRow): number {
  return row.cancelledByProvider + row.cancelledByClient + row.cancelledUnknown + (row.expired ?? 0);
}

/** Missions closes qui comptent pour l'artisan : celles que l'équipe a annulées ne disent rien de lui. */
function ended(row: MissionOutcomeRow): number {
  return row.completed + fellThrough(row);
}

/** Part des missions closes menées à terme ; null tant qu'aucune n'est close. */
export function completionRate(row: MissionOutcomeRow): number | null {
  const total = ended(row);
  return total === 0 ? null : row.completed / total;
}

/**
 * Artisan à regarder de près : un client dit que le travail a été fait malgré l'annulation, ou la plupart de ses
 * missions closes ont été annulées par lui ou par ses clients, ou sont restées sans suite.
 */
export function needsAttention(row: MissionOutcomeRow): boolean {
  if (row.workDoneAnyway > 0) {
    return true;
  }
  const total = ended(row);
  return total >= MIN_ENDED_TO_JUDGE && fellThrough(row) > total / 2;
}

/**
 * Suivi des missions par artisan : retenues, menées à terme, annulées et par qui. Un artisan retenu reçoit l'adresse
 * et le numéro du client ; celui qui est souvent retenu puis annulé travaille peut-être hors de l'app.
 */
@Component({
  selector: 'app-mission-outcomes',
  imports: [RouterLink, RowLink, InitialsPipe, Icon, ToolbarActions],
  styles: `
    .num {
      text-align: right;
      font-variant-numeric: tabular-nums;
    }
    .zero {
      color: var(--muted);
    }
    /* Les en-têtes ne passent pas à la ligne ailleurs ; celui-ci est long et sa colonne doit rester à l'écran */
    th.long {
      white-space: normal;
      min-width: 110px;
    }
    td.num .cell-sub {
      white-space: nowrap;
    }
  `,
  template: `
    <div class="page">
      <p class="page-intro">
        Ce que sont devenues les missions de chaque artisan. Un artisan retenu reçoit l’adresse et le numéro du client :
        s’il est souvent retenu puis annulé, ou si ses missions restent sans suite, le travail se fait peut-être hors de
        Bolodem.
      </p>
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
          <div class="card-toolbar">
            <div class="tabs" role="group" aria-label="Période">
              @for (p of periods; track p.days) {
                <button type="button" class="tab" [class.on]="days() === p.days" [attr.aria-pressed]="days() === p.days"
                  (click)="days.set(p.days)">{{ p.label }}</button>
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
                  <th class="num">Retenues</th>
                  <th class="num">À terme</th>
                  <th class="num">Annulées</th>
                  <th class="num long">Travail fait hors de l’app</th>
                </tr>
              </thead>
              <tbody>
                @for (r of rows(); track r.businessId) {
                  @let rate = percent(r);
                  @let cancelled = cancelledBy(r);
                  <tr appRowLink>
                    <td>
                      <div class="cell-user">
                        <span class="avatar">{{ r.businessName | initials }}</span>
                        <span>
                          <a class="cell-main" [routerLink]="['/providers', r.businessId]">{{ r.businessName }}</a>
                          @if (flagged(r)) {
                            <div><span class="pill terra">À regarder</span></div>
                          }
                        </span>
                      </div>
                    </td>
                    <td class="num">
                      <span class="fw-bold">{{ r.assigned }}</span>
                      @if (r.running) { <div class="cell-sub">{{ r.running }} en cours</div> }
                    </td>
                    <td class="num">
                      {{ r.completed }}
                      @if (rate) { <div class="cell-sub">{{ rate }}</div> }
                    </td>
                    <td class="num" [class.zero]="!cancelled.total">
                      {{ cancelled.total }}
                      @if (cancelled.detail) { <div class="cell-sub">{{ cancelled.detail }}</div> }
                    </td>
                    <td class="num" [class.zero]="!r.workDoneAnyway">
                      <span [class.fw-bold]="r.workDoneAnyway">{{ r.workDoneAnyway }}</span>
                      @if (r.followUpPending) {
                        <div class="cell-sub">{{ r.followUpPending }} sans réponse</div>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else if (!loading()) {
          <div class="empty">Aucune mission attribuée sur cette période.</div>
        }
      </section>
    </div>
  `,
})
export class MissionOutcomesPage {
  private readonly api = inject(AdminApi);

  /** 0 : depuis le début. */
  protected readonly periods = [
    { days: 30, label: '30 jours' },
    { days: 90, label: '90 jours' },
    { days: 0, label: 'Depuis le début' },
  ];
  protected readonly days = signal(90);
  protected readonly rows = signal<MissionOutcomeRow[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly flagged = needsAttention;

  constructor() {
    effect(() => void this.load(this.days()));
  }

  /** « 89 % » des missions closes menées à terme ; vide tant qu'aucune n'est close. */
  protected percent(row: MissionOutcomeRow): string {
    const rate = completionRate(row);
    return rate === null ? '' : `${Math.round(rate * 100)} %`;
  }

  /**
   * Missions annulées et par qui, en une cellule. Une annulation dont l'auteur n'a pas été noté vient d'un client ;
   * « sans suite » : close d'office après trente jours sans aucune étape.
   */
  protected cancelledBy(row: MissionOutcomeRow): { total: number; detail: string } {
    const parts: [number, string][] = [
      [row.cancelledByProvider, 'artisan'],
      [row.cancelledByClient + row.cancelledUnknown, 'client'],
      [row.cancelledByTeam, 'équipe'],
      [row.expired ?? 0, 'sans suite'],
    ];
    return {
      total: parts.reduce((sum, [count]) => sum + count, 0),
      detail: parts.filter(([count]) => count > 0).map(([count, who]) => `${who} : ${count}`).join(' · '),
    };
  }

  /** Export de la liste affichée. */
  protected exportCsv(): void {
    downloadCsv(
      'suivi-missions',
      ['Entreprise', 'Retenues', 'En cours', 'Menées à terme', 'Annulées par l’artisan', 'Annulées par le client',
        'Annulées par l’équipe', 'Restées sans suite', 'Travail fait hors de l’app', 'Relances « non »',
        'Relances sans réponse'],
      this.rows().map((r) => [r.businessName, r.assigned, r.running, r.completed, r.cancelledByProvider,
        r.cancelledByClient + r.cancelledUnknown, r.cancelledByTeam, r.expired ?? 0, r.workDoneAnyway, r.followUpNo,
        r.followUpPending]),
    );
  }

  private async load(days: number): Promise<void> {
    this.loading.set(true);
    try {
      this.rows.set(await this.api.missionOutcomes(days));
      this.error.set(null);
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.loading.set(false);
    }
  }
}
