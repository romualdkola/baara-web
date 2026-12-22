import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { AdminApi } from '../../core/admin-api';
import { errorMessage } from '../../core/auth';
import { JournalEntry, StaffView } from '../../core/models';
import { downloadCsv } from '../../shared/csv';
import { DayTimePipe, InitialsPipe } from '../../shared/format';
import { Icon } from '../../shared/icon';
import { ActionPipe, TARGET_TYPES, actionLabel } from '../../shared/labels';
import { ToolbarActions } from '../../shared/toolbar';

const PAGE = 50;

const ICONS: Record<string, string> = {
  ACCOUNT: 'user',
  VERIFICATION: 'shield',
  REVIEW: 'star',
  REQUEST: 'file',
  TRADE: 'layers',
  STAFF: 'team',
  BROADCAST: 'bell',
  APP_CONFIG: 'phone',
  LEGAL: 'file',
};

/**
 * Journal de toute l'équipe : chaque action (validation, suspension, note, message consulté, notification…) avec son
 * auteur et sa cible. Réservé au super admin. Les plus récentes en premier, 50 par 50.
 */
@Component({
  selector: 'app-journal',
  imports: [FormsModule, RouterLink, ActionPipe, DayTimePipe, InitialsPipe, Icon, ToolbarActions],
  styles: `
    .filters {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      align-items: center;
    }
    .filters select {
      width: auto;
      min-width: 180px;
    }
    .check {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: 13px;
      color: var(--ink-soft);
      white-space: nowrap;
    }
    .check input {
      width: 16px;
      height: 16px;
      accent-color: var(--terra);
    }
    .note {
      max-width: 420px;
      white-space: normal;
      color: var(--ink-soft);
    }
    .more {
      display: flex;
      justify-content: center;
    }
  `,
  template: `
    <div class="page">
      <p class="page-intro">Toutes les actions de l’équipe : qui a fait quoi, sur quel compte, dossier ou métier, et quand.</p>
      <ng-template appToolbar>
        <button type="button" class="btn light" [disabled]="!rows().length" (click)="exportCsv()">
          <app-icon name="download" [size]="17" /> Exporter (CSV)
        </button>
      </ng-template>

      @if (error()) {
        <div class="notice terra" role="alert">{{ error() }}</div>
      }

      <section class="card flush">
        <div class="card-header" style="flex-direction: column; align-items: stretch">
          <div class="tabs line" role="group" aria-label="Type de cible">
            @for (t of types; track t.label) {
              <button type="button" class="tab" [class.on]="targetType() === t.value" [attr.aria-pressed]="targetType() === t.value"
                (click)="targetType.set(t.value)">{{ t.label }}</button>
            }
          </div>
          <div class="filters">
            <input class="search" type="search" placeholder="Nom, note, membre de l’équipe…" aria-label="Rechercher dans le journal"
              [ngModel]="q()" (ngModelChange)="typed($event)" />
            <select aria-label="Membre de l’équipe" [ngModel]="staffId()" (ngModelChange)="staffId.set($event)">
              <option [ngValue]="null">Toute l’équipe</option>
              @for (s of staff(); track s.id) {
                <option [ngValue]="s.id">{{ s.fullName }}</option>
              }
            </select>
            <label class="check">
              <input type="checkbox" [ngModel]="showLogins()" (ngModelChange)="showLogins.set($event)" />
              Afficher les connexions
            </label>
          </div>
        </div>

        @if (rows().length) {
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Action</th>
                  <th>Cible</th>
                  <th>Détail</th>
                  <th>Par</th>
                  <th class="text-end">Quand</th>
                </tr>
              </thead>
              <tbody>
                @for (e of rows(); track e.id) {
                  <tr>
                    <td>
                      <div class="cell-user">
                        <span class="avatar" [class]="tone(e)"><app-icon [name]="icons[e.targetType] || 'history'" [size]="17" /></span>
                        <div class="cell-main">{{ e.action | action }}</div>
                      </div>
                    </td>
                    <td>
                      @let link = targetLink(e);
                      @if (link) {
                        <a class="cell-main" [routerLink]="link.path" [queryParams]="link.query">{{ targetName(e) }}</a>
                      } @else {
                        <div class="cell-main">{{ targetName(e) }}</div>
                      }
                      <div class="cell-sub">{{ targets[e.targetType] || e.targetType }}</div>
                    </td>
                    <td class="note small">{{ e.note || '—' }}</td>
                    <td>
                      <div class="cell-user">
                        <span class="avatar" style="width: 30px; height: 30px; font-size: 11px">{{ e.staffName | initials }}</span>
                        <span class="small">{{ e.staffName || 'Système' }}</span>
                      </div>
                    </td>
                    <td class="text-end small muted" style="white-space: nowrap">{{ e.createdAt | dayTime }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          @if (hasMore()) {
            <div class="card-footer more">
              <button type="button" class="btn light" [disabled]="loading()" (click)="more()">
                {{ loading() ? 'Chargement…' : 'Afficher les ' + page + ' suivantes' }}
              </button>
            </div>
          }
        } @else if (!loading()) {
          <div class="card-body"><p class="muted" style="margin: 0">Aucune action ne correspond à ces filtres.</p></div>
        }
      </section>
    </div>
  `,
})
export class JournalPage {
  private readonly api = inject(AdminApi);

  protected readonly page = PAGE;
  protected readonly icons = ICONS;
  protected readonly targets = TARGET_TYPES;
  protected readonly types = [
    { value: null, label: 'Tout' },
    ...Object.entries(TARGET_TYPES).map(([value, label]) => ({ value, label })),
  ];

  protected readonly targetType = signal<string | null>(null);
  protected readonly staffId = signal<number | null>(null);
  protected readonly q = signal('');
  private readonly query = signal('');
  protected readonly showLogins = signal(false);
  protected readonly rows = signal<JournalEntry[]>([]);
  protected readonly staff = signal<StaffView[]>([]);
  protected readonly hasMore = signal(false);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  private readonly filter = computed(() => ({
    targetType: this.targetType(),
    staffId: this.staffId(),
    q: this.query(),
    hideLogins: this.showLogins() ? null : 'true',
  }));
  private timer: ReturnType<typeof setTimeout> | undefined;
  private generation = 0;

  constructor() {
    this.api.staff().then((s) => this.staff.set(s), () => undefined);
    effect(() => {
      this.filter();
      this.load(false);
    });
  }

  protected typed(value: string): void {
    this.q.set(value);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.query.set(value.trim()), 300);
  }

  protected more(): void {
    this.load(true);
  }

  protected tone(e: JournalEntry): string {
    if (/SUSPENDED|REJECTED|HIDDEN|LOCKED|SIGNED_OUT/.test(e.action)) return 'avatar terra';
    if (/APPROVED|REACTIVATED|RESTORED|CREATED/.test(e.action)) return 'avatar green';
    if (e.action === 'MESSAGES_VIEWED' || e.action === 'BROADCAST_SENT') return 'avatar yellow';
    return 'avatar';
  }

  protected targetName(e: JournalEntry): string {
    if (e.targetType === 'BROADCAST') return 'Annonce';
    if (e.targetType === 'APP_CONFIG') return 'Configuration de l’app';
    return e.targetLabel || `${TARGET_TYPES[e.targetType] ?? e.targetType} n° ${e.targetId}`;
  }

  protected targetLink(e: JournalEntry): { path: string[]; query?: Record<string, number> } | null {
    if (e.targetId === null) return null;
    switch (e.targetType) {
      case 'ACCOUNT':
        return { path: ['/clients'], query: { id: e.targetId } };
      case 'VERIFICATION':
        return { path: ['/verifications', String(e.targetId)] };
      case 'REQUEST':
        return { path: ['/requests', String(e.targetId)] };
      case 'BUSINESS':
        return { path: ['/providers', String(e.targetId)] };
      case 'CITY':
      case 'COUNTRY':
        return { path: ['/cities'] };
      case 'BROADCAST':
        return { path: ['/notifications'] };
      case 'TRADE':
        return { path: ['/trades'] };
      case 'STAFF':
        return { path: ['/team'] };
      case 'APP_CONFIG':
        return { path: ['/app-config'] };
      case 'LEGAL':
        return { path: ['/legal'] };
      default:
        return null;
    }
  }

  protected exportCsv(): void {
    downloadCsv(
      'journal',
      ['Date (UTC)', 'Action', 'Type de cible', 'Cible', 'Détail', 'Membre de l’équipe'],
      this.rows().map((e) => [
        e.createdAt.slice(0, 16).replace('T', ' '),
        actionLabel(e.action),
        TARGET_TYPES[e.targetType] ?? e.targetType,
        this.targetName(e),
        e.note,
        e.staffName ?? 'Système',
      ]),
    );
  }

  private async load(append: boolean): Promise<void> {
    const generation = ++this.generation;
    const before = append ? this.rows().at(-1)?.id ?? null : null;
    this.loading.set(true);
    this.error.set(null);
    try {
      const page = await this.api.journal({ ...this.filter(), before, limit: PAGE });
      if (generation !== this.generation) return;
      this.rows.set(append ? [...this.rows(), ...page] : page);
      this.hasMore.set(page.length === PAGE);
    } catch (e) {
      if (generation === this.generation) this.error.set(errorMessage(e));
    } finally {
      if (generation === this.generation) this.loading.set(false);
    }
  }
}
