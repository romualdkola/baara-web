import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { AdminApi } from '../../core/admin-api';
import { AuthService, errorMessage } from '../../core/auth';
import { CountryCities, PlanRow, QuotaRule, TradeRow } from '../../core/models';
import { FcfaPipe } from '../../shared/format';
import { Icon } from '../../shared/icon';

/** Limite d'un plan en clair. */
export function limitLabel(monthlyProposals: number | null): string {
  if (monthlyProposals === null) return 'Propositions illimitées';
  return `${monthlyProposals} proposition${monthlyProposals > 1 ? 's' : ''} par mois`;
}

/** Zone limitée en clair : « Plomberie à Ouagadougou », « Tous les métiers, partout »… */
export function zoneLabel(rule: Pick<QuotaRule, 'city' | 'trade'>): string {
  const trade = rule.trade ?? 'Tous les métiers';
  return rule.city ? `${trade} à ${rule.city}` : `${trade}, dans toutes les villes`;
}

interface PlanDraft {
  label: string;
  priceFcfa: number;
  monthlyProposals: number | null;
  unlimited: boolean;
}

/**
 * Plans des artisans : nom, prix et limite mensuelle de propositions, puis les zones (ville et/ou métier) où la
 * limite du plan gratuit s'applique. Sans zone, personne n'est limité. Seul le super admin modifie.
 */
@Component({
  selector: 'app-plans',
  imports: [FormsModule, Icon, FcfaPipe],
  styleUrl: './plans.scss',
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Plans</h1>
          <p class="muted">
            Ce que paient les artisans, et où la limite du plan gratuit s’applique. Les invitations
            d’un client restent toujours gratuites.
          </p>
        </div>
      </div>

      @if (error()) {
        <div class="notice terra" role="alert">{{ error() }}</div>
      }
      @if (saved()) {
        <div class="notice green" role="status">{{ saved() }}</div>
      }

      <section class="card flush">
        <div class="card-header">
          <div class="card-title"><h2>Les plans</h2></div>
          <span class="muted small"
            >Le paiement dans l’app n’existe pas encore : un plan payant s’accorde depuis la fiche
            du prestataire.</span
          >
        </div>
        <div class="card-body">
          <div class="plans">
            @for (p of plans(); track p.code) {
              @let d = drafts()[p.code];
              <div class="plan" [class.featured]="p.featured">
                <div class="plan-head">
                  <strong>{{ p.label }}</strong>
                  <span class="pill {{ p.activeBusinesses ? 'green-soft' : '' }}">
                    {{
                      p.code === 'FREE'
                        ? 'par défaut'
                        : p.activeBusinesses + ' abonné' + (p.activeBusinesses > 1 ? 's' : '')
                    }}
                  </span>
                </div>
                @if (canEdit() && d) {
                  <label class="field"
                    >Nom
                    <input [name]="p.code + '-label'" maxlength="40" [(ngModel)]="d.label" />
                  </label>
                  <label class="field"
                    >Prix par mois (FCFA)
                    <input
                      [name]="p.code + '-price'"
                      type="number"
                      min="0"
                      step="500"
                      [(ngModel)]="d.priceFcfa"
                    />
                  </label>
                  <label class="check">
                    <input
                      type="checkbox"
                      [name]="p.code + '-unlimited'"
                      [(ngModel)]="d.unlimited"
                    />
                    Propositions illimitées
                  </label>
                  @if (!d.unlimited) {
                    <label class="field"
                      >Propositions par mois
                      <input
                        [name]="p.code + '-limit'"
                        type="number"
                        min="0"
                        max="1000"
                        [(ngModel)]="d.monthlyProposals"
                      />
                    </label>
                  }
                  <button
                    type="button"
                    class="btn green small"
                    [disabled]="busy() || !changed(p)"
                    (click)="savePlan(p)"
                  >
                    Enregistrer
                  </button>
                } @else {
                  <span class="price">{{
                    p.priceFcfa ? (p.priceFcfa | fcfa) + ' / mois' : 'Gratuit'
                  }}</span>
                  <span class="muted">{{ limit(p.monthlyProposals) }}</span>
                }
                @if (p.featured) {
                  <span class="small muted"
                    >Mise en avant sur la carte et dans « Meilleurs artisans » : à venir.</span
                  >
                }
              </div>
            }
          </div>
        </div>
      </section>

      <section class="card flush">
        <div class="card-header">
          <div class="card-title">
            <h2>Zones limitées</h2>
            <span class="muted">{{ rules().length }} zone{{ rules().length > 1 ? 's' : '' }}</span>
          </div>
          <span class="muted small"
            >La limite du plan gratuit ne s’applique que dans ces zones. Activez-la quand les
            artisans y reçoivent assez de demandes.</span
          >
        </div>
        <div class="card-body">
          @if (!rules().length) {
            <div class="notice">Aucune zone : aucun artisan n’est limité pour l’instant.</div>
          }
          @for (r of rules(); track r.id) {
            <div class="list-line">
              <span class="avatar green"><app-icon name="pin" [size]="17" /></span>
              <span class="grow"
                ><strong>{{ zone(r) }}</strong></span
              >
              @if (canEdit()) {
                <button
                  type="button"
                  class="btn small light"
                  [disabled]="busy()"
                  (click)="removeRule(r)"
                >
                  Retirer
                </button>
              }
            </div>
          }

          @if (canEdit()) {
            <div class="row add-zone">
              <label class="field"
                >Pays
                <select name="country" [(ngModel)]="countryCode" (ngModelChange)="cityId = null">
                  <option [ngValue]="null">Tous les pays</option>
                  @for (c of countries(); track c.code) {
                    <option [ngValue]="c.code">{{ c.name }}</option>
                  }
                </select>
              </label>
              <label class="field"
                >Ville
                <select name="city" [(ngModel)]="cityId" [disabled]="!countryCode">
                  <option [ngValue]="null" disabled>Choisir une ville</option>
                  @for (c of cities(); track c.id) {
                    <option [ngValue]="c.id">{{ c.name }}</option>
                  }
                </select>
              </label>
              <label class="field"
                >Métier
                <select name="trade" [(ngModel)]="tradeId">
                  <option [ngValue]="null">Tous les métiers</option>
                  @for (t of trades(); track t.id) {
                    <option [ngValue]="t.id">{{ t.label }}</option>
                  }
                </select>
              </label>
              <button
                type="button"
                class="btn green"
                [disabled]="busy() || (countryCode !== null && cityId === null)"
                (click)="addRule()"
              >
                <app-icon name="plus" [size]="16" /> Activer la limite
              </button>
            </div>
            @if (countryCode && cityId === null) {
              <p class="small muted">
                Choisissez une ville, ou « Tous les pays » pour limiter partout.
              </p>
            }
          }
        </div>
      </section>
    </div>
  `,
})
export class PlansPage {
  private readonly api = inject(AdminApi);
  private readonly auth = inject(AuthService);

  protected readonly canEdit = computed(() => this.auth.can('admin'));
  protected readonly plans = signal<PlanRow[]>([]);
  protected readonly drafts = signal<Record<string, PlanDraft>>({});
  protected readonly rules = signal<QuotaRule[]>([]);
  protected readonly countries = signal<CountryCities[]>([]);
  protected readonly trades = signal<TradeRow[]>([]);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly saved = signal<string | null>(null);
  protected countryCode: string | null = null;
  protected cityId: number | null = null;
  protected tradeId: number | null = null;

  protected readonly limit = limitLabel;
  protected readonly zone = zoneLabel;

  constructor() {
    this.load();
  }

  protected cities(): { id: number; name: string }[] {
    return this.countries().find((c) => c.code === this.countryCode)?.cities ?? [];
  }

  protected changed(p: PlanRow): boolean {
    const d = this.drafts()[p.code];
    if (!d) return false;
    const limit = d.unlimited ? null : d.monthlyProposals;
    return (
      d.label.trim() !== p.label || d.priceFcfa !== p.priceFcfa || limit !== p.monthlyProposals
    );
  }

  protected async savePlan(p: PlanRow): Promise<void> {
    const d = this.drafts()[p.code];
    if (!d) return;
    if (!d.unlimited && (d.monthlyProposals === null || d.monthlyProposals < 0)) {
      this.error.set('Indiquez un nombre de propositions par mois, ou cochez « illimitées ».');
      return;
    }
    await this.run(async () => {
      this.setPlans(
        await this.api.updatePlan(p.code, {
          label: d.label.trim() || undefined,
          priceFcfa: d.priceFcfa,
          ...(d.unlimited ? { unlimited: true } : { monthlyProposals: d.monthlyProposals ?? 0 }),
        }),
      );
      this.saved.set(`Plan ${d.label.trim() || p.label} enregistré.`);
    });
  }

  protected async addRule(): Promise<void> {
    await this.run(async () => {
      this.rules.set(await this.api.addQuotaRule(this.cityId, this.tradeId));
      this.saved.set('Limite activée dans cette zone.');
    });
  }

  protected async removeRule(r: QuotaRule): Promise<void> {
    await this.run(async () => {
      this.rules.set(await this.api.removeQuotaRule(r.id));
      this.saved.set(`Limite retirée : ${zoneLabel(r)}.`);
    });
  }

  private setPlans(plans: PlanRow[]): void {
    this.plans.set(plans);
    this.drafts.set(
      Object.fromEntries(
        plans.map((p) => [
          p.code,
          {
            label: p.label,
            priceFcfa: p.priceFcfa,
            monthlyProposals: p.monthlyProposals ?? 5,
            unlimited: p.monthlyProposals === null,
          },
        ]),
      ),
    );
  }

  private async load(): Promise<void> {
    await this.run(async () => {
      const [plans, rules, trades] = await Promise.all([
        this.api.plans(),
        this.api.quotaRules(),
        this.api.trades(),
      ]);
      this.setPlans(plans);
      this.rules.set(rules);
      this.trades.set(trades.filter((t) => t.active));
      this.saved.set(null);
    });
    try {
      this.countries.set(await this.api.countries());
    } catch {
      // Sans la liste des villes, on peut encore limiter un métier partout
    }
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    this.saved.set(null);
    try {
      await action();
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
