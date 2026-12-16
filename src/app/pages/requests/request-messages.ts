import { Component, computed, effect, inject, input, signal } from '@angular/core';

import { AdminApi } from '../../core/admin-api';
import { errorMessage } from '../../core/auth';
import { MessageThread } from '../../core/models';
import { DayTimePipe, InitialsPipe } from '../../shared/format';
import { Icon } from '../../shared/icon';

/**
 * Messages d'une demande, pour un litige ou un signalement : un onglet par entreprise, la conversation façon messagerie.
 * Les échanges sont privés : ils ne s'affichent qu'à la demande, et chaque consultation est inscrite au journal.
 */
@Component({
  selector: 'app-request-messages',
  imports: [DayTimePipe, InitialsPipe, Icon],
  styles: `
    .gate {
      display: flex;
      align-items: center;
      gap: 14px;
      flex-wrap: wrap;
    }
    .gate p {
      flex: 1;
      min-width: 220px;
      margin: 0;
    }
    .chat {
      display: flex;
      flex-direction: column;
      gap: 10px;
      max-height: 460px;
      overflow-y: auto;
      padding: 4px 2px;
    }
    .msg {
      display: flex;
      gap: 10px;
      align-items: flex-end;
      max-width: 82%;
    }
    .msg.pro {
      align-self: flex-end;
      flex-direction: row-reverse;
    }
    .msg .avatar {
      width: 30px;
      height: 30px;
      font-size: 11px;
      flex: none;
    }
    .bubble {
      background: var(--gray-100);
      border-radius: 12px 12px 12px 4px;
      padding: 9px 13px;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .msg.pro .bubble {
      background: var(--green-light);
      border-radius: 12px 12px 4px 12px;
    }
    .bubble p {
      margin: 0;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
    .meta {
      font-size: 11.5px;
      color: var(--muted);
    }
    .attachment {
      align-self: flex-start;
    }
  `,
  template: `
    <section class="card flush">
      <div class="card-header">
        <div class="card-title">
          <h3>Messages</h3>
          <span class="muted">Échanges entre le client et les prestataires</span>
        </div>
        @if (threads(); as list) {
          <span class="pill">{{ list.length }} fil{{ list.length > 1 ? 's' : '' }}</span>
        }
      </div>
      <div class="card-body">
        @if (threads() === null) {
          <div class="gate">
            <app-icon class="muted" name="lock" [size]="22" />
            <p class="small muted">
              Conversations privées. À ouvrir pour un litige ou un signalement : votre consultation sera inscrite au journal
              de l’équipe.
            </p>
            <button type="button" class="btn light" [disabled]="busy()" (click)="open()">
              <app-icon name="message" [size]="16" /> Afficher les messages
            </button>
          </div>
        } @else if (!threads()!.length) {
          <p class="muted" style="margin: 0">Aucun message échangé sur cette demande.</p>
        } @else {
          @if (threads()!.length > 1) {
            <div class="tabs line" role="tablist">
              @for (t of threads(); track t.businessId; let i = $index) {
                <button type="button" class="tab" role="tab" [class.on]="i === tab()" [attr.aria-selected]="i === tab()"
                  (click)="tab.set(i)">{{ t.businessName }} · {{ t.messages.length }}</button>
              }
            </div>
          }
          @if (current(); as t) {
            <div class="small muted">Avec <strong>{{ t.businessName }}</strong> · le client à gauche, le prestataire à droite</div>
            <div class="chat">
              @for (m of t.messages; track m.id) {
                <div class="msg" [class.pro]="m.side === 'PROVIDER'">
                  <span class="avatar" [class.green]="m.side === 'PROVIDER'">{{ m.senderName | initials }}</span>
                  <div class="bubble">
                    @if (m.body) {
                      <p>{{ m.body }}</p>
                    }
                    @if (m.documentId) {
                      <button type="button" class="btn small light attachment" (click)="openDocument(m.documentId)">
                        <app-icon name="image" [size]="15" /> Pièce jointe
                      </button>
                    }
                    <span class="meta">{{ m.senderName || 'Sans nom' }} · {{ m.createdAt | dayTime }}{{ m.readAt ? ' · lu' : '' }}</span>
                  </div>
                </div>
              }
            </div>
          }
        }
        @if (error()) {
          <div class="notice terra" role="alert">{{ error() }}</div>
        }
      </div>
    </section>
  `,
})
export class RequestMessages {
  private readonly api = inject(AdminApi);

  readonly requestId = input.required<number>();

  protected readonly threads = signal<MessageThread[] | null>(null);
  protected readonly tab = signal(0);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly current = computed(() => this.threads()?.[this.tab()] ?? null);

  constructor() {
    // Une autre demande : les messages se referment
    effect(() => {
      this.requestId();
      this.threads.set(null);
      this.tab.set(0);
    });
  }

  protected async open(): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      this.threads.set(await this.api.requestMessages(this.requestId()));
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }

  protected async openDocument(documentId: number): Promise<void> {
    try {
      window.open(await this.api.documentUrl(documentId), '_blank', 'noopener');
    } catch (e) {
      this.error.set(errorMessage(e));
    }
  }
}
