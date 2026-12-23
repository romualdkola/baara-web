import { Component, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { AdminApi } from '../../core/admin-api';
import { errorMessage } from '../../core/auth';
import { LiveService } from '../../core/live';
import { SupportDetail } from '../../core/models';
import { AgoPipe, DayTimePipe } from '../../shared/format';
import { Icon } from '../../shared/icon';
import { BadgePipe, SUPPORT_CATEGORIES } from '../../shared/labels';
import { ReasonDialog } from '../../shared/reason-dialog';

/**
 * Une demande d'aide : l'échange avec l'utilisateur, ses captures d'écran, puis la réponse
 * (l'utilisateur est prévenu) ou la clôture sans réponse.
 */
@Component({
  selector: 'app-support-ticket',
  imports: [FormsModule, RouterLink, AgoPipe, DayTimePipe, BadgePipe, Icon, ReasonDialog],
  template: `
    <div class="page">
      <a class="back" routerLink="/support"
        ><app-icon name="arrow-left" [size]="15" /> Demandes d’aide</a
      >
      @if (error()) {
        <div class="notice terra" role="alert">{{ error() }}</div>
      }
      @if (detail(); as d) {
        @let t = d.row.ticket;
        @let status = t.status | badge: 'support';
        <section class="card">
          <div class="head">
            <span class="avatar big green"><app-icon name="help" [size]="30" /></span>
            <div class="grow">
              <div class="row">
                <h2 class="record-title">{{ t.subject }}</h2>
                <span class="pill {{ status.tone }}">{{ status.label }}</span>
              </div>
              <div class="row small muted facts">
                <span
                  ><app-icon name="note" [size]="14" />
                  {{ categories[t.category] || t.category }}</span
                >
                <span>
                  <app-icon name="user" [size]="14" />
                  <a [routerLink]="['/clients']" [queryParams]="{ id: d.row.accountId }">{{
                    d.row.accountName || 'Sans nom'
                  }}</a>
                  · {{ d.row.accountPhone }}
                </span>
                <span><app-icon name="clock" [size]="14" /> ouverte {{ t.createdAt | ago }}</span>
              </div>
            </div>
          </div>
        </section>

        <section class="card flush">
          <div class="card-header">
            <div class="card-title">
              <h2>Échange</h2>
              <span class="muted">{{ d.messages.length }}</span>
            </div>
          </div>
          <div class="card-body thread">
            @for (m of d.messages; track m.id) {
              <div class="bubble" [class.team]="m.fromTeam">
                <div class="small who">
                  <strong>{{
                    m.fromTeam ? m.staffName || 'Équipe' : d.row.accountName || 'Utilisateur'
                  }}</strong>
                  <span class="muted">{{ m.createdAt | dayTime }}</span>
                </div>
                @if (m.documentId; as doc) {
                  @if (urls()[doc]; as url) {
                    <a [href]="url" target="_blank" rel="noopener"
                      ><img [src]="url" alt="Capture jointe"
                    /></a>
                  } @else {
                    <span class="small muted"
                      ><app-icon name="image" [size]="14" /> Capture en cours de chargement…</span
                    >
                  }
                }
                <div class="body">{{ m.body }}</div>
              </div>
            }
            @if (t.status === 'CLOSED') {
              <div class="notice">
                Close {{ d.closedAt | dayTime
                }}{{ d.closedBy ? ' par ' + d.closedBy : ' par l’utilisateur' }}. Si l’utilisateur
                écrit de nouveau, la demande revient dans « À répondre ».
              </div>
            }
          </div>
        </section>

        <section class="card">
          <h2 class="reply-title">Répondre</h2>
          <label class="field">
            Message à l’utilisateur (il reçoit une notification)
            <textarea
              name="reply"
              rows="5"
              maxlength="2000"
              [ngModel]="reply()"
              (ngModelChange)="reply.set($event)"
              placeholder="Bonjour, merci pour votre message…"
            ></textarea>
          </label>
          <div class="row actions">
            <button
              type="button"
              class="btn green"
              [disabled]="busy() || !reply().trim()"
              (click)="answer(false)"
            >
              <app-icon name="message" [size]="17" /> Répondre
            </button>
            <button
              type="button"
              class="btn light"
              [disabled]="busy() || !reply().trim()"
              (click)="answer(true)"
            >
              Répondre et clore
            </button>
            <span class="grow"></span>
            @if (t.status !== 'CLOSED') {
              <button
                type="button"
                class="btn light"
                [disabled]="busy()"
                (click)="closing.set(true)"
              >
                Clore sans répondre
              </button>
            }
          </div>
        </section>
      }
    </div>

    @if (closing()) {
      <app-reason-dialog
        title="Clore sans répondre"
        confirmLabel="Clore"
        message="L’utilisateur n’est pas prévenu. La note reste interne. S’il écrit de nouveau, la demande se rouvre."
        fieldLabel="Note (facultative)"
        [required]="false"
        [presets]="closeNotes"
        [busy]="busy()"
        (cancelled)="closing.set(false)"
        (confirmed)="close($event)"
      />
    }
  `,
  styles: `
    .head {
      display: flex;
      gap: 16px;
      align-items: center;
    }
    .head .record-title {
      margin: 0;
      font-size: 22px;
    }
    .facts {
      gap: 6px 18px;
      margin-top: 6px;
    }
    .facts span {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .thread {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .bubble {
      max-width: 75%;
      padding: 12px 16px;
      border-radius: 14px;
      background: var(--gray-100);
      align-self: flex-start;
    }
    .bubble.team {
      align-self: flex-end;
      background: var(--green-light, #e6f2ec);
    }
    .who {
      display: flex;
      gap: 10px;
      margin-bottom: 4px;
    }
    .body {
      white-space: pre-wrap;
      line-height: 1.55;
    }
    .bubble img {
      display: block;
      max-width: 260px;
      max-height: 260px;
      border-radius: 10px;
      margin: 6px 0;
    }
    .reply-title {
      margin: 0 0 12px;
      font-size: 17px;
    }
    .actions {
      margin-top: 12px;
      gap: 10px;
    }
  `,
})
export class SupportTicketPage {
  private readonly api = inject(AdminApi);
  private readonly router = inject(Router);

  readonly id = input.required<string>();

  protected readonly categories = SUPPORT_CATEGORIES;
  protected readonly closeNotes = [
    'Demande en double',
    'Problème réglé par téléphone',
    'Message sans objet',
  ];

  protected readonly detail = signal<SupportDetail | null>(null);
  protected readonly urls = signal<Record<number, string>>({});
  protected readonly reply = signal('');
  protected readonly error = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly closing = signal(false);

  /** Change à chaque lecture et à chaque action : une réponse plus ancienne est ignorée. */
  private version = 0;

  constructor() {
    effect(() => {
      const id = Number(this.id());
      this.detail.set(null);
      this.reply.set('');
      this.load(id);
    });
    // Le compte complète sa demande pendant qu'on la lit : la réponse en cours de rédaction est gardée
    inject(LiveService).on(['support'], () => this.load(Number(this.id()), true), () => Number(this.id()));
  }

  protected async answer(close: boolean): Promise<void> {
    const d = this.detail();
    if (!d) return;
    await this.run(async () => {
      this.show(await this.api.answerSupport(d.row.ticket.id, this.reply().trim(), close));
      this.reply.set('');
      if (close) await this.next();
    });
  }

  protected async close(note: string): Promise<void> {
    const d = this.detail();
    if (!d) return;
    await this.run(async () => {
      this.show(await this.api.closeSupport(d.row.ticket.id, note));
      this.closing.set(false);
    });
  }

  /** Demande en attente suivante, sinon retour à la liste. */
  private async next(): Promise<void> {
    const open = await this.api.supportTickets('OPEN').catch(() => []);
    const next = open.find((r) => r.ticket.id !== this.detail()?.row.ticket.id);
    await this.router.navigate(next ? ['/support', next.ticket.id] : ['/support']);
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.version++;
    try {
      await action();
      this.error.set(null);
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }

  /** live : relecture en direct, qui laisse affichée l'erreur d'une action et n'en ajoute pas. */
  private async load(id: number, live = false): Promise<void> {
    if (live && this.busy()) return;
    const version = ++this.version;
    try {
      const ticket = await this.api.supportTicket(id);
      if (version !== this.version) return;
      this.show(ticket);
      if (!live) this.error.set(null);
    } catch (e) {
      if (!live && version === this.version) this.error.set(errorMessage(e));
    }
  }

  /** Affiche la demande et charge les captures jointes (adresses signées, valables quelques minutes). */
  private show(d: SupportDetail): void {
    this.detail.set(d);
    for (const m of d.messages) {
      const doc = m.documentId;
      if (doc && !this.urls()[doc]) {
        this.api
          .documentUrl(doc)
          .then((url) => this.urls.update((u) => ({ ...u, [doc]: url })))
          // Capture introuvable ou lien refusé : le message s'affiche sans elle
          .catch(() => undefined);
      }
    }
  }
}
