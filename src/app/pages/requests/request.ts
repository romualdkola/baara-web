import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AdminApi } from '../../core/admin-api';
import { AuthService, errorMessage } from '../../core/auth';
import { LiveService } from '../../core/live';
import { AdminRequestDetail } from '../../core/models';
import { DayPipe, DayTimePipe, FcfaPipe, InitialsPipe, PhonePipe } from '../../shared/format';
import { BadgePipe } from '../../shared/labels';
import { HistoryList } from '../../shared/history-list';
import { Icon } from '../../shared/icon';
import { ReasonDialog } from '../../shared/reason-dialog';
import { ToolbarActions } from '../../shared/toolbar';
import { RequestMessages } from './request-messages';

const SLOTS: Record<string, string> = { MORNING: 'matin', AFTERNOON: 'après-midi', EVENING: 'soir', ANYTIME: 'peu importe' };

/** Statuts d'une demande que l'équipe peut encore annuler, comme côté API. */
const CANCELLABLE = new Set(['PUBLISHED', 'OFFERS_RECEIVED', 'ASSIGNED', 'IN_PROGRESS', 'DISPUTED']);

/** Détail d'une demande : client, besoin, propositions reçues, mission et ses étapes. */
@Component({
  selector: 'app-request',
  imports: [PhonePipe, RouterLink, BadgePipe, DayPipe, DayTimePipe, FcfaPipe, InitialsPipe, Icon, RequestMessages, ReasonDialog, HistoryList, ToolbarActions],
  styleUrl: './request.scss',
  template: `
    <div class="page">
      <a class="back" routerLink="/requests"><app-icon name="arrow-left" [size]="15" /> Demandes et missions</a>
      <ng-template appToolbar>
        @if (cancellable()) {
          <button type="button" class="btn light-terra" (click)="cancelling.set(true)">
            <app-icon name="ban" [size]="17" /> Annuler la demande
          </button>
        }
      </ng-template>
      @if (cancelling()) {
        <app-reason-dialog title="Annuler la demande" confirmLabel="Annuler la demande" fieldLabel="Motif, envoyé au client"
          message="Définitif. Le client reçoit le motif et l’artisan retenu est prévenu dans l’app ; les propositions en cours sont closes."
          [maxLength]="300" [presets]="cancelReasons" [busy]="busy()" (cancelled)="cancelling.set(false)" (confirmed)="cancel($event)" />
      }
      @if (error()) {
        <div class="notice terra" role="alert">{{ error() }}</div>
      }
      @if (detail(); as d) {
        @let r = d.request;
        @let status = r.status | badge: 'request';
        <section class="card">
          <div class="head">
            <span class="avatar big terra"><app-icon name="file" [size]="34" /></span>
            <div class="grow">
              <div class="row">
                <h2 class="record-title">{{ r.title }}</h2>
                <span class="pill {{ status.tone }}">{{ status.label }}</span>
                @if (r.urgent) {
                  <span class="pill terra-soft">Urgent</span>
                }
              </div>
              <div class="row small muted facts">
                <span class="pill">{{ d.ref }}</span>
                <span><app-icon name="tools" [size]="14" /> {{ r.trade.label }}</span>
                <span><app-icon name="pin" [size]="14" /> {{ r.district }}</span>
                <span><app-icon name="calendar" [size]="14" /> créée le {{ r.createdAt | dayTime }}</span>
              </div>
            </div>
          </div>
        </section>

        <div class="split">
          <div class="main">
            <section class="card flush">
              <div class="card-header">
                <div class="card-title">
                  <h3>Propositions</h3>
                  <span class="muted">{{ r.proposals.length }} reçue{{ r.proposals.length > 1 ? 's' : '' }}</span>
                </div>
              </div>
              <div class="card-body tight">
                @for (p of r.proposals; track p.id) {
                  @let ps = p.status | badge: 'proposal';
                  <div class="list-line">
                    <span class="avatar">{{ p.business.displayName | initials }}</span>
                    <span class="grow">
                      <a [routerLink]="['/providers', p.business.id]"><strong>{{ p.business.displayName }}</strong></a>
                      <span class="small muted">
                        {{ p.partsIncluded ? 'pièces comprises' : 'pièces en plus' }}
                        @if (p.proposedAt) { · passage {{ p.proposedAt | dayTime }} }
                        @if (p.message) { · « {{ p.message }} » }
                      </span>
                    </span>
                    <strong>{{ p.priceFcfa | fcfa }}</strong>
                    <span class="pill {{ ps.tone }}">{{ ps.label }}</span>
                  </div>
                } @empty {
                  <p class="muted" style="margin: 0; padding: 16px 0">Aucune proposition envoyée au client.</p>
                }
              </div>
            </section>

            @if (r.mission; as m) {
              @let ms = m.status | badge: 'mission';
              <section class="card flush">
                <div class="card-header">
                  <div class="card-title">
                    <h3>Mission</h3>
                    <span class="muted">
                      <a [routerLink]="['/providers', m.business.id]">{{ m.business.displayName }}</a>
                      @if (m.artisanName) { · {{ m.artisanName }} }
                    </span>
                  </div>
                  <div class="card-toolbar">
                    <span class="pill {{ ms.tone }}">{{ ms.label }}</span>
                    <strong class="price">{{ m.priceFcfa | fcfa }}</strong>
                  </div>
                </div>
                <div class="card-body">
                  <ol class="steps">
                    @for (step of steps(); track step.label) {
                      <li [class.done]="!!step.at">
                        <span class="bullet" aria-hidden="true">
                          @if (step.at) { <app-icon name="check" [size]="14" [stroke]="2.5" /> }
                        </span>
                        <span class="grow">{{ step.label }}</span>
                        <span class="small muted">{{ step.at | dayTime }}</span>
                      </li>
                    }
                  </ol>
                  @if (m.paidAt) {
                    <div class="notice green">Payée en espèces le {{ m.paidAt | dayTime }}@if (m.reviewed) { · avis laissé }</div>
                  }
                </div>
              </section>
            }
            @if (auth.can('moderate')) {
              <app-request-messages [requestId]="r.id" />
            }
            @if (d.history.length) {
              <section class="card flush">
                <div class="card-header"><div class="card-title"><h3>Historique admin</h3></div></div>
                <div class="card-body tight"><app-history-list [entries]="d.history" /></div>
              </section>
            }
          </div>

          <div class="side">
            <section class="card flush">
              <div class="card-header"><div class="card-title"><h3>Besoin</h3></div></div>
              <div class="card-body">
                @if (r.description) {
                  <p style="margin: 0">{{ r.description }}</p>
                }
                <div>
                  <div class="info-line"><span>Lieu</span><strong>{{ r.district }}</strong></div>
                  @if (r.address) {
                    <div class="info-line"><span>Adresse</span><strong>{{ r.address }}</strong></div>
                  }
                  <div class="info-line"><span>Quand</span>
                    <strong>{{ r.preferredDate ? (r.preferredDate | day) + ', ' : '' }}{{ slot() }}</strong></div>
                  <div class="info-line"><span>Budget</span><strong>{{ r.budgetFcfa | fcfa }}</strong></div>
                  <div class="info-line"><span>Mode</span>
                    <strong>{{ r.mode === 'INVITATION' ? 'Invitation directe' : 'Corbeille' }}</strong></div>
                </div>
                @if (r.cancellationReason) {
                  <div class="notice">Annulée : {{ r.cancellationReason }}</div>
                }
              </div>
            </section>

            <section class="card flush">
              <div class="card-header"><div class="card-title"><h3>Client</h3></div></div>
              <div class="card-body">
                @let cs = d.client.status | badge: 'account';
                <div class="list-line" style="padding: 0; border: 0">
                  <span class="avatar">{{ d.client.fullName | initials }}</span>
                  <span class="grow">
                    <strong>{{ d.client.fullName || 'Sans nom' }}</strong>
                    <span class="small muted">{{ d.client.phone | phone }}</span>
                  </span>
                  <span class="pill {{ cs.tone }}">{{ cs.label }}</span>
                </div>
                <a class="btn small light" routerLink="/clients" [queryParams]="{ id: d.client.id }">Voir la fiche du client</a>
              </div>
            </section>
          </div>
        </div>
      }
    </div>
  `,
})
export class RequestPage {
  private readonly api = inject(AdminApi);
  protected readonly auth = inject(AuthService);

  readonly id = input.required<string>();

  protected readonly detail = signal<AdminRequestDetail | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly cancelling = signal(false);
  protected readonly busy = signal(false);
  protected readonly cancelReasons = ['Demande frauduleuse', 'Artisan injoignable', 'Client injoignable', 'Litige entre les deux parties'];
  protected readonly cancellable = computed(
    () => this.auth.can('moderate') && CANCELLABLE.has(this.detail()?.request.status ?? ''),
  );
  protected readonly slot = computed(() => SLOTS[this.detail()?.request.timeSlot ?? ''] ?? '');
  protected readonly steps = computed(() => {
    const m = this.detail()?.request.mission;
    if (!m) return [];
    return [
      { label: 'Prévue', at: m.scheduledAt },
      { label: 'En route', at: m.enRouteAt },
      { label: 'Sur place', at: m.onSiteAt },
      { label: 'Travaux commencés', at: m.startedAt },
      { label: 'Travaux terminés', at: m.doneAt },
      { label: 'Confirmée par le client', at: m.confirmedAt },
    ];
  });

  /** Change à chaque lecture et à chaque action : une réponse plus ancienne est ignorée. */
  private version = 0;

  constructor() {
    effect(() => {
      this.cancelling.set(false);
      this.load(Number(this.id()));
    });
    inject(LiveService).on(['requests'], () => this.load(Number(this.id()), true), () => Number(this.id()));
  }

  protected async cancel(reason: string): Promise<void> {
    this.busy.set(true);
    this.version++;
    try {
      this.detail.set(await this.api.cancelRequest(Number(this.id()), reason));
      this.error.set(null);
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.cancelling.set(false);
      this.busy.set(false);
    }
  }

  /** live : relecture en direct, qui laisse affichée l'erreur d'une action et n'en ajoute pas. */
  private load(id: number, live = false): void {
    if (live && this.busy()) return;
    const version = ++this.version;
    this.api
      .request(id)
      .then((d) => {
        if (version !== this.version) return;
        this.detail.set(d);
        if (!live) this.error.set(null);
      })
      .catch((e) => {
        if (!live && version === this.version) this.error.set(errorMessage(e));
      });
  }
}
