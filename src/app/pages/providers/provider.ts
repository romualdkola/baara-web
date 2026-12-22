import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AdminApi } from '../../core/admin-api';
import { AuthService, errorMessage } from '../../core/auth';
import { ProviderDetail } from '../../core/models';
import { AccountActions } from '../../shared/account-actions';
import { DayPipe, DayTimePipe, FcfaPipe, InitialsPipe, PhonePipe, RatingPipe } from '../../shared/format';
import { HistoryList } from '../../shared/history-list';
import { BadgePipe } from '../../shared/labels';
import { ReasonDialog } from '../../shared/reason-dialog';
import { Icon } from '../../shared/icon';
import { ProviderGallery } from './provider-gallery';
import { ProviderPlan } from './provider-plan';

/** Fiche prestataire : chiffres, équipe, missions, avis (masquables), historique ; suspension et notes internes. */
@Component({
  selector: 'app-provider',
  imports: [PhonePipe, RouterLink, AccountActions, HistoryList, ReasonDialog, BadgePipe, DayPipe, DayTimePipe, FcfaPipe, InitialsPipe, RatingPipe, Icon, ProviderPlan, ProviderGallery],
  styleUrl: './provider.scss',
  template: `
    <div class="page">
      <a class="back" routerLink="/providers"><app-icon name="arrow-left" [size]="15" /> Prestataires</a>
      @if (error()) {
        <div class="notice terra" role="alert">{{ error() }}</div>
      }
      @if (detail(); as d) {
        @let status = d.status | badge: 'provider';
        <section class="card flush">
          <div class="card-body overview">
            <div class="profile">
              <span class="avatar big">{{ d.businessName | initials }}</span>
              <div class="profile-main">
                <div class="profile-top">
                  <div class="profile-id">
                    <div class="row">
                      <h2 class="record-title">{{ d.businessName }}</h2>
                      <span class="pill {{ status.tone }}">{{ status.label }}</span>
                      @if (!d.available) {
                        <span class="pill">Indisponible</span>
                      }
                    </div>
                    <div class="row small muted facts">
                      <span><app-icon name="tools" [size]="14" /> {{ tradeLabels() }}</span>
                      <span><app-icon name="pin" [size]="14" /> {{ d.radiusKm }} km</span>
                      @if (d.manager) {
                        <span><app-icon name="user" [size]="14" /> {{ d.manager.fullName }}</span>
                        <span><app-icon name="phone" [size]="14" /> {{ d.manager.phone | phone }}</span>
                      }
                      <span><app-icon name="calendar" [size]="14" /> membre depuis {{ d.createdAt | day }}</span>
                    </div>
                  </div>
                </div>
                <div class="stat-boxes">
                  <div class="stat-box"><strong>{{ d.stats.ratingAvg | rating }}</strong><span>note · {{ d.stats.ratingCount }} avis</span></div>
                  <div class="stat-box"><strong>{{ d.stats.completedMissions }}</strong>
                    <span>missions · {{ d.stats.cancelledMissions }} annulée{{ d.stats.cancelledMissions > 1 ? 's' : '' }}</span></div>
                  <div class="stat-box"><strong>{{ d.stats.volumePaidFcfa | fcfa }}</strong><span>encaissés</span></div>
                  <div class="stat-box"><strong>{{ d.stats.pendingProposals }}</strong><span>propositions en cours</span></div>
                </div>
              </div>
            </div>
            @if (d.manager) {
              <app-account-actions [accountId]="d.manager.accountId" [status]="d.manager.accountStatus"
                [subject]="d.manager.fullName || 'Le prestataire'" (changed)="reload()" />
            }
          </div>
          <div class="tab-bar">
            <div class="tabs line" role="group" aria-label="Rubrique">
              @for (t of tabs; track t.value) {
                <button type="button" class="tab" [class.on]="tab() === t.value" [attr.aria-pressed]="tab() === t.value"
                  (click)="tab.set(t.value)">{{ t.label }}</button>
              }
            </div>
          </div>
        </section>

        @if (d.manager?.deletionScheduledAt; as scheduledAt) {
          <div class="notice" role="status">
            <strong>Suppression du compte du gérant programmée le {{ scheduledAt | day }}</strong>, à sa demande.
            Il peut encore l’annuler en se reconnectant à l’app.
            <a [routerLink]="['/clients']" [queryParams]="{ id: d.manager?.accountId }">Voir le compte</a>
          </div>
        }
        @if (d.status === 'SUSPENDED') {
          <div class="notice terra">
            Compte suspendu : le prestataire n’apparaît plus dans les recherches et ne voit plus la corbeille.
            Ses missions en cours restent visibles par les clients.
          </div>
        }

        <div class="split">
          <section class="card flush main">
            <div class="card-header">
              <div class="card-title">
                <h2>{{ tabLabel() }}</h2>
              </div>
            </div>
            <div class="card-body tight">
              @switch (tab()) {
                @case ('missions') {
                  @for (m of d.missions; track m.missionId) {
                    @let ms = m.status | badge: 'mission';
                    <a class="list-line" [routerLink]="['/requests', m.requestId]">
                      <span class="grow">
                        <strong>{{ m.title }}</strong>
                        <span class="small muted">{{ m.ref }} · {{ m.clientName }} · {{ m.district }} · {{ m.scheduledAt | dayTime }}</span>
                      </span>
                      <strong>{{ m.priceFcfa | fcfa }}</strong>
                      <span class="pill {{ ms.tone }}">{{ ms.label }}</span>
                    </a>
                  } @empty {
                    <p class="muted empty-line">Aucune mission pour l’instant.</p>
                  }
                }
                @case ('reviews') {
                  @for (r of d.reviews; track r.id) {
                    <div class="list-line review">
                      <span class="avatar">{{ r.clientName | initials }}</span>
                      <span class="grow">
                        <strong class="row" style="gap: 8px">
                          {{ r.clientName }}
                          <span class="stars" [attr.aria-label]="r.rating + ' étoile' + (r.rating > 1 ? 's' : '')">
                            @for (i of [1, 2, 3, 4, 5]; track i) {
                              <app-icon name="star" [size]="14" [fill]="i <= r.rating ? 'currentColor' : 'none'" [class.off]="i > r.rating" />
                            }
                          </span>
                          @if (r.hidden) {
                            <span class="pill ink">Masqué</span>
                          }
                        </strong>
                        <span class="small muted">
                          @if (r.comment) { « {{ r.comment }} » }
                          @if (r.tags) { {{ r.tags.split(',').join(', ') }} }
                        </span>
                        @if (r.reply) {
                          <span class="small reply">Réponse de l’entreprise : « {{ r.reply }} »</span>
                        }
                        @if (r.hidden && r.hiddenReason) {
                          <span class="small muted">Masqué : {{ r.hiddenReason }}</span>
                        }
                      </span>
                      <span class="small muted">{{ r.createdAt | day }}</span>
                      @if (auth.can('moderate')) {
                        <button type="button" class="btn small" [class.light]="!r.hidden" [class.light-green]="r.hidden"
                          (click)="reviewAction.set({ id: r.id, hide: !r.hidden })">
                          <app-icon [name]="r.hidden ? 'eye' : 'eye-off'" [size]="15" /> {{ r.hidden ? 'Rétablir' : 'Masquer' }}
                        </button>
                      }
                    </div>
                  } @empty {
                    <p class="muted empty-line">Aucun avis pour l’instant.</p>
                  }
                }
                @case ('gallery') {
                  <app-provider-gallery [businessId]="d.businessId" (changed)="reload()" />
                }
                @case ('history') {
                  <app-history-list [entries]="d.history" />
                }
              }
            </div>
          </section>

          <div class="side">
              <app-provider-plan [businessId]="d.businessId" />
              @if (d.description || d.yearsExperience) {
                <section class="card flush">
                  <div class="card-header"><div class="card-title"><h3>Présentation</h3></div></div>
                  <div class="card-body">
                    @if (d.yearsExperience) {
                      <div class="info-line"><span>Expérience</span><strong>{{ d.yearsExperience }} ans</strong></div>
                    }
                    @if (d.description) {
                      <p style="margin: 0">{{ d.description }}</p>
                    }
                  </div>
                </section>
              }
              @if (d.members.length > 1) {
                <section class="card flush">
                  <div class="card-header"><div class="card-title"><h3>Équipe</h3>
                    <span class="muted">{{ d.members.length }} membres</span></div></div>
                  <div class="card-body tight">
                    @for (m of d.members; track m.accountId) {
                      @let v = m.verificationStatus | badge: 'provider';
                      <div class="list-line">
                        <span class="avatar green">{{ m.fullName | initials }}</span>
                        <span class="grow"><strong>{{ m.fullName }}</strong>
                          <span class="small muted">{{ m.role === 'MANAGER' ? 'Gérant' : 'Artisan' }} · {{ m.phone | phone }}</span></span>
                        <span class="pill {{ v.tone }}">{{ v.label }}</span>
                      </div>
                    }
                  </div>
                </section>
              }
          </div>
        </div>
      }
    </div>

    @if (reviewAction(); as a) {
      @if (a.hide) {
        <app-reason-dialog title="Masquer l’avis" confirmLabel="Masquer"
          message="L’avis disparaît de l’app et ne compte plus dans la note de l’entreprise. Il pourra être rétabli."
          [presets]="hideReasons" [busy]="busy()"
          (cancelled)="reviewAction.set(null)" (confirmed)="moderateReview(a, $event)" />
      } @else {
        <app-reason-dialog title="Rétablir l’avis" tone="green" confirmLabel="Rétablir"
          message="L’avis redevient visible et compte de nouveau dans la note de l’entreprise."
          fieldLabel="Note (facultative)" [required]="false" [busy]="busy()"
          (cancelled)="reviewAction.set(null)" (confirmed)="moderateReview(a, $event)" />
      }
    }
  `,
})
export class ProviderPage {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(AdminApi);

  readonly id = input.required<string>();

  protected readonly tabs = [
    { value: 'missions', label: 'Missions' },
    { value: 'reviews', label: 'Avis' },
    { value: 'gallery', label: 'Galerie' },
    { value: 'history', label: 'Historique admin' },
  ] as const;
  protected readonly tab = signal<'missions' | 'reviews' | 'gallery' | 'history'>('missions');
  protected readonly tabLabel = computed(() => this.tabs.find((t) => t.value === this.tab())?.label ?? '');
  protected readonly detail = signal<ProviderDetail | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly reviewAction = signal<{ id: number; hide: boolean } | null>(null);
  protected readonly hideReasons = ['Propos injurieux ou discriminants', 'Faux avis', 'Données personnelles', 'Hors sujet'];
  protected readonly tradeLabels = computed(() => this.detail()?.trades.map((t) => t.label).join(', ') || 'Aucun métier');

  constructor() {
    effect(() => {
      this.id();
      this.reload();
    });
  }

  protected async moderateReview(a: { id: number; hide: boolean }, text: string): Promise<void> {
    this.busy.set(true);
    try {
      await (a.hide ? this.api.hideReview(a.id, text) : this.api.restoreReview(a.id, text));
      this.reviewAction.set(null);
      await this.reload();
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }

  protected async reload(): Promise<void> {
    try {
      this.detail.set(await this.api.provider(Number(this.id())));
      this.error.set(null);
    } catch (e) {
      this.error.set(errorMessage(e));
    }
  }
}
