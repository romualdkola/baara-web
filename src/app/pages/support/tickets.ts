import { Component, computed, effect, inject, signal } from '@angular/core';
import { Router } from '@angular/router';

import { AdminApi } from '../../core/admin-api';
import { errorMessage } from '../../core/auth';
import { LiveService } from '../../core/live';
import { SupportRow, SupportStatus } from '../../core/models';
import { AgoPipe } from '../../shared/format';
import { Icon } from '../../shared/icon';
import { SUPPORT_CATEGORIES } from '../../shared/labels';

/** Demandes d'aide écrites depuis l'app : à répondre (les plus anciennes d'abord), répondues, closes. */
@Component({
  selector: 'app-support-tickets',
  imports: [AgoPipe, Icon],
  template: `
    <div class="page">
      <p class="page-intro">Écrites depuis la page « Aide » de l’app. L’utilisateur reçoit une notification à chaque réponse.</p>

      @if (error()) {
        <div class="notice terra" role="alert">{{ error() }}</div>
      }

      <section class="card flush">
        <div class="card-header">
          <div class="card-title">
            @if (!loading() && !error()) {
              <h2 role="status">
                {{ total() }} demande{{ total() > 1 ? 's' : '' }} {{ statusWord() }}
              </h2>
              @if (capped()) {
                <span class="muted">les {{ limit }} premières sont affichées</span>
              }
            } @else {
              <h2>Demandes d’aide</h2>
            }
          </div>
          <div class="card-toolbar">
            <div class="tabs" role="group" aria-label="Statut des demandes">
              @for (t of statuses; track t.value) {
                <button
                  type="button"
                  class="tab"
                  [class.on]="status() === t.value"
                  [attr.aria-pressed]="status() === t.value"
                  (click)="status.set(t.value)"
                >
                  {{ t.label }}
                </button>
              }
            </div>
          </div>
        </div>

        @if (rows().length) {
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Demande</th>
                  <th>Compte</th>
                  <th>Dernier message</th>
                  <th>{{ status() === 'OPEN' ? 'En attente depuis' : 'Mise à jour' }}</th>
                  <th class="text-end">Action</th>
                </tr>
              </thead>
              <tbody>
                @for (r of rows(); track r.ticket.id) {
                  <tr class="clickable" (click)="open(r)">
                    <td>
                      <div class="cell-user">
                        <span class="avatar green"><app-icon name="help" [size]="18" /></span>
                        <span>
                          <div class="cell-main">{{ r.ticket.subject }}</div>
                          <div class="cell-sub">
                            {{ categories[r.ticket.category] || r.ticket.category }} ·
                            {{ r.messageCount }} message{{ r.messageCount > 1 ? 's' : '' }}
                          </div>
                        </span>
                      </div>
                    </td>
                    <td>
                      <div class="cell-main">{{ r.accountName || 'Sans nom' }}</div>
                      <div class="cell-sub">{{ r.accountPhone }}</div>
                    </td>
                    <td class="last">
                      <div class="cell-sub">
                        <strong>{{ r.ticket.lastFromTeam ? 'Équipe' : 'Utilisateur' }} :</strong>
                        {{ r.ticket.lastMessage }}
                      </div>
                    </td>
                    <td>
                      <span class="pill" [class.terra-soft]="status() === 'OPEN' && old(r)">{{
                        r.ticket.updatedAt | ago
                      }}</span>
                    </td>
                    <td class="text-end">
                      <button
                        type="button"
                        class="btn small"
                        [class.light-green]="status() === 'OPEN'"
                        [class.light]="status() !== 'OPEN'"
                        (click)="open(r); $event.stopPropagation()"
                      >
                        {{ status() === 'OPEN' ? 'Répondre' : 'Voir' }}
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else if (!loading()) {
          <div class="empty">
            {{
              status() === 'OPEN'
                ? 'Aucune demande en attente. Tout est à jour.'
                : 'Aucune demande.'
            }}
          </div>
        }
      </section>
    </div>
  `,
  styles: `
    .last {
      max-width: 340px;
    }
    .last .cell-sub {
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
  `,
})
export class SupportTicketsPage {
  private readonly api = inject(AdminApi);
  private readonly router = inject(Router);

  protected readonly categories = SUPPORT_CATEGORIES;
  protected readonly statuses: { value: SupportStatus; label: string }[] = [
    { value: 'OPEN', label: 'À répondre' },
    { value: 'ANSWERED', label: 'Répondues' },
    { value: 'CLOSED', label: 'Closes' },
  ];

  protected readonly status = signal<SupportStatus>('OPEN');
  protected readonly rows = signal<SupportRow[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  /** L'API renvoie 500 demandes au plus par file. */
  protected readonly limit = 500;
  protected readonly total = computed(() => this.rows().length);
  protected readonly capped = computed(() => this.total() >= this.limit);
  protected readonly statusWord = computed(
    () =>
      ({ OPEN: 'à répondre', ANSWERED: 'répondue', CLOSED: 'close' })[this.status()] +
      (this.status() !== 'OPEN' && this.total() > 1 ? 's' : ''),
  );

  constructor() {
    effect(() => {
      this.load(this.status());
    });
    inject(LiveService).on(['support'], () => this.load(this.status(), true));
  }

  /** Plus de 24 h sans réponse : l'objectif annoncé dans l'app est dépassé. */
  protected old(r: SupportRow): boolean {
    return Date.now() - new Date(r.ticket.updatedAt).getTime() > 24 * 3600 * 1000;
  }

  protected open(r: SupportRow): void {
    this.router.navigate(['/support', r.ticket.id]);
  }

  private async load(status: SupportStatus, quiet = false): Promise<void> {
    if (!quiet) this.loading.set(true);
    try {
      const rows = await this.api.supportTickets(status);
      if (status !== this.status()) return;
      this.rows.set(rows);
      this.error.set(null);
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.loading.set(false);
    }
  }
}
