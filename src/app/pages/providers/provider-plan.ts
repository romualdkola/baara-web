import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { AdminApi } from '../../core/admin-api';
import { AuthService, errorMessage } from '../../core/auth';
import { BusinessPlan } from '../../core/models';
import { DayPipe, FcfaPipe } from '../../shared/format';

/** Vrai si la période d'abonnement est en cours à cet instant. */
export function isActive(period: { startsAt: string; endsAt: string }, now = new Date()): boolean {
  return new Date(period.startsAt) <= now && new Date(period.endsAt) > now;
}

/**
 * Plan d'un prestataire sur sa fiche : plan en cours, propositions du mois, historique. Le super admin accorde
 * un plan payant pour 1 à 12 mois (paiement Mobile Money reçu hors de l'app) ou arrête un abonnement.
 */
@Component({
  selector: 'app-provider-plan',
  imports: [FormsModule, DayPipe, FcfaPipe],
  template: `
    <section class="card flush">
      <div class="card-header">
        <div class="card-title">
          <h3>Plan</h3>
          @if (plan(); as p) {
            <span class="pill {{ p.current.plan.code === 'FREE' ? '' : 'green' }}">{{
              p.current.plan.label
            }}</span>
          }
        </div>
      </div>
      <div class="card-body">
        @if (error()) {
          <div class="notice terra" role="alert">{{ error() }}</div>
        }
        @if (plan(); as p) {
          @if (p.current.endsAt) {
            <div class="info-line">
              <span>Jusqu’au</span><strong>{{ p.current.endsAt | day }}</strong>
            </div>
          }
          <div class="info-line">
            <span>Propositions ce mois-ci</span>
            <strong
              >{{ p.current.quota.used
              }}{{
                p.current.quota.limit !== null && p.current.quota.enforced
                  ? ' / ' + p.current.quota.limit
                  : ''
              }}</strong
            >
          </div>
          @if (!p.current.quota.enforced) {
            <p class="small muted" style="margin: 0">
              Aucune zone limitée dans ses métiers : il n’est pas limité.
            </p>
          }

          @if (p.history.length) {
            <h4 class="small muted" style="margin: 12px 0 4px">Historique</h4>
            @for (h of p.history; track h.id) {
              <div class="list-line">
                <span class="grow">
                  <strong>{{ label(h.planCode) }}</strong>
                  <span class="small muted"
                    >{{ h.startsAt | day }} → {{ h.endsAt | day
                    }}{{ h.note ? ' · ' + h.note : '' }}</span
                  >
                </span>
                @if (canEdit() && active(h)) {
                  <button
                    type="button"
                    class="btn small light"
                    [disabled]="busy()"
                    (click)="end(h.id)"
                  >
                    Arrêter
                  </button>
                }
              </div>
            }
          }

          @if (canEdit()) {
            <form class="grant" (ngSubmit)="grant()">
              <h4 class="small muted" style="margin: 12px 0 4px">Accorder un plan</h4>
              <div class="row">
                <label class="field"
                  >Plan
                  <select name="plan" [(ngModel)]="planCode">
                    @for (o of paidPlans(); track o.code) {
                      <option [ngValue]="o.code">
                        {{ o.label }} · {{ o.priceFcfa | fcfa }} / mois
                      </option>
                    }
                  </select>
                </label>
                <label class="field"
                  >Durée
                  <select name="months" [(ngModel)]="months">
                    @for (m of monthChoices; track m) {
                      <option [ngValue]="m">{{ m }} mois</option>
                    }
                  </select>
                </label>
              </div>
              <label class="field"
                >Note (paiement reçu, référence…)
                <input
                  name="note"
                  maxlength="300"
                  [(ngModel)]="note"
                  placeholder="Orange Money, réf. 12345"
                />
              </label>
              <button class="btn green small" type="submit" [disabled]="busy() || !planCode">
                Accorder
              </button>
              <p class="small muted" style="margin: 0">
                Les gérants reçoivent une notification. Un renouvellement du même plan s’ajoute à la
                fin de la période en cours.
              </p>
            </form>
          }
        } @else if (!error()) {
          <p class="muted" style="margin: 0">Chargement…</p>
        }
      </div>
    </section>
  `,
  styles: `
    .grant {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
  `,
})
export class ProviderPlan {
  private readonly api = inject(AdminApi);
  private readonly auth = inject(AuthService);

  readonly businessId = input.required<number>();

  protected readonly canEdit = computed(() => this.auth.can('admin'));
  protected readonly plan = signal<BusinessPlan | null>(null);
  protected readonly paidPlans = computed(
    () => this.plan()?.current.plans.filter((p) => p.priceFcfa > 0) ?? [],
  );
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly monthChoices = [1, 3, 6, 12];
  protected readonly active = (h: { startsAt: string; endsAt: string }) => isActive(h);
  protected planCode: string | null = null;
  protected months = 1;
  protected note = '';

  constructor() {
    effect(() => {
      this.businessId();
      this.run(async () => this.show(await this.api.businessPlan(this.businessId())));
    });
  }

  protected label(code: string): string {
    return this.plan()?.current.plans.find((p) => p.code === code)?.label ?? code;
  }

  protected async grant(): Promise<void> {
    const code = this.planCode;
    if (!code) return;
    await this.run(async () => {
      this.show(await this.api.grantPlan(this.businessId(), code, this.months, this.note.trim()));
      this.note = '';
    });
  }

  protected async end(subscriptionId: number): Promise<void> {
    await this.run(async () =>
      this.show(await this.api.endSubscription(this.businessId(), subscriptionId)),
    );
  }

  private show(plan: BusinessPlan): void {
    this.plan.set(plan);
    this.planCode ??= plan.current.plans.find((p) => p.priceFcfa > 0)?.code ?? null;
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      await action();
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
