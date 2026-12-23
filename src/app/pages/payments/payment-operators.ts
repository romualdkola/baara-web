import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { AdminApi } from '../../core/admin-api';
import { AuthService, errorMessage } from '../../core/auth';
import { PaymentOperator } from '../../core/payment-models';

const SAMPLE_AMOUNT = 5000;

/** Code tel que l'artisan le compose, pour un paiement de 5 000 FCFA. */
export function previewUssd(template: string, receiver: string | null): string {
  return template.replaceAll('{receiver}', receiver || '________').replaceAll('{amount}', String(SAMPLE_AMOUNT));
}

const blank = (value: string | null | undefined) => (value ?? '').trim();

/**
 * Vrai quand l'enregistrement change la destination de l'argent : autre numéro, autre code à composer, ou opérateur
 * rouvert. L'API exige alors un code de double authentification du moment ; fermer un opérateur n'en demande pas.
 */
export function redirectsMoney(saved: PaymentOperator, draft: PaymentOperator): boolean {
  return (
    blank(saved.receiverNumber) !== blank(draft.receiverNumber) ||
    blank(saved.ussdTemplate) !== blank(draft.ussdTemplate) ||
    (draft.enabled && !saved.enabled)
  );
}

const numberOrNone = (value: string | null | undefined) => blank(value) || 'aucun numéro';

/** Phrase affichée avant de demander le code : le numéro change, ou l'opérateur rouvre vers le même numéro. */
export function moneyChangeNotice(saved: PaymentOperator, draft: PaymentOperator): string {
  if (blank(saved.receiverNumber) !== blank(draft.receiverNumber)) {
    return `Vous changez où va l’argent des artisans (${numberOrNone(saved.receiverNumber)} → ${numberOrNone(draft.receiverNumber)}).`;
  }
  if (blank(saved.ussdTemplate) !== blank(draft.ussdTemplate)) {
    return `Vous changez le code que les artisans composent ; l’argent va toujours au ${numberOrNone(draft.receiverNumber)}.`;
  }
  return `Vous rouvrez cet opérateur : l’argent des artisans ira au ${numberOrNone(draft.receiverNumber)}.`;
}

/** Comptes Mobile Money qui reçoivent l'argent. Seul le super admin les modifie ; chaque changement va au journal. */
@Component({
  selector: 'app-payment-operators',
  imports: [FormsModule],
  styles: `
    .operator-head,
    .operator-form {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 14px;
    }
    .operator-form {
      align-items: flex-end;
      margin: 10px 0 22px;
    }
    .operator-form .field {
      flex: 0 1 340px;
    }
    .operator-form .check,
    .operator-form .btn {
      margin-bottom: 8px;
    }
    .operator-form .field.code {
      flex: 0 1 220px;
    }
    .change {
      margin: -12px 0 22px;
    }
  `,
  template: `
    <section class="card flush">
      <div class="card-header">
        <div class="card-title"><h2>Comptes qui reçoivent l’argent</h2></div>
        <span class="muted small">Sans opérateur ouvert, l’app propose d’écrire à l’équipe.</span>
      </div>
      <div class="card-body">
        @if (error()) {
          <div class="notice terra" role="alert">{{ error() }}</div>
        }
        @if (saved()) {
          <div class="notice green" role="status">{{ saved() }}</div>
        }
        @for (o of drafts(); track o.code) {
          <div class="operator-head">
            <strong>{{ o.label }}</strong>
            <span class="pill" [class.green-soft]="open().has(o.code)">{{ open().has(o.code) ? 'Ouvert' : 'Fermé' }}</span>
            <span class="small muted">Code pour 5 000 FCFA : {{ preview(o.ussdTemplate, o.receiverNumber) }}</span>
          </div>
          @if (canEdit()) {
            <div class="operator-form">
              <label class="field"
                >Numéro qui reçoit (8 chiffres)
                <input [name]="o.code + '-number'" inputmode="numeric" maxlength="8" [(ngModel)]="o.receiverNumber" />
              </label>
              <label class="field"
                >Code à composer ({{ '{receiver}' }} : numéro, {{ '{amount}' }} : montant)
                <input [name]="o.code + '-ussd'" maxlength="80" [(ngModel)]="o.ussdTemplate" />
              </label>
              <label class="check">
                <input type="checkbox" [name]="o.code + '-enabled'" [(ngModel)]="o.enabled" />
                Proposé dans l’app
              </label>
              @if (needsCode(o)) {
                <label class="field code"
                  >Code de votre appli d’authentification
                  <input
                    [name]="o.code + '-totp'"
                    inputmode="numeric"
                    autocomplete="one-time-code"
                    maxlength="6"
                    [ngModel]="codes()[o.code] ?? ''"
                    (ngModelChange)="setCode(o.code, $event)"
                  />
                </label>
              }
              <button type="button" class="btn green small" [disabled]="busy() || !ready(o)" (click)="save(o)">Enregistrer</button>
            </div>
            @if (needsCode(o)) {
              <p class="small muted change">
                {{ changeNotice(o) }} Vérifiez chaque chiffre, puis saisissez un code du moment.
              </p>
            }
          }
        }
      </div>
    </section>
  `,
})
export class PaymentOperators {
  private readonly api = inject(AdminApi);
  private readonly auth = inject(AuthService);

  protected readonly canEdit = computed(() => this.auth.can('admin'));
  protected readonly drafts = signal<PaymentOperator[]>([]);
  /** Opérateurs tels qu'enregistrés, pour savoir ce que la saisie en cours change. */
  private readonly savedOperators = signal<PaymentOperator[]>([]);
  /** Codes de double authentification saisis, par opérateur ; jamais gardés après l'envoi. */
  protected readonly codes = signal<Record<string, string>>({});
  /** État enregistré, et non la case en cours de modification. */
  protected readonly open = signal(new Set<string>());
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly saved = signal<string | null>(null);
  protected readonly preview = previewUssd;

  constructor() {
    void this.run(async () => this.show(await this.api.paymentOperators()));
  }

  protected needsCode(o: PaymentOperator): boolean {
    const saved = this.savedOperators().find((s) => s.code === o.code);
    return saved !== undefined && redirectsMoney(saved, o);
  }

  protected ready(o: PaymentOperator): boolean {
    return !this.needsCode(o) || /^\d{6}$/.test(this.codes()[o.code] ?? '');
  }

  /** Ce que l'enregistrement va changer, dit en clair avant de demander le code. */
  protected changeNotice(o: PaymentOperator): string {
    const saved = this.savedOperators().find((s) => s.code === o.code);
    return saved ? moneyChangeNotice(saved, o) : '';
  }

  protected setCode(operator: string, code: string): void {
    this.codes.update((codes) => ({ ...codes, [operator]: code.trim() }));
  }

  protected save(o: PaymentOperator): Promise<void> {
    return this.run(async () => {
      const receiverNumber = o.receiverNumber?.trim();
      const totpCode = this.needsCode(o) ? this.codes()[o.code] : undefined;
      // Un code ne sert qu'une fois : il est effacé de l'écran, que l'enregistrement réussisse ou non
      this.setCode(o.code, '');
      this.show(
        await this.api.updatePaymentOperator(o.code, {
          ...(receiverNumber ? { receiverNumber } : {}),
          ussdTemplate: o.ussdTemplate.trim(),
          enabled: o.enabled,
          ...(totpCode ? { totpCode } : {}),
        }),
      );
      this.saved.set(`${o.label} enregistré. Faites un essai avec ce code avant de l’annoncer.`);
    });
  }

  private show(operators: PaymentOperator[]): void {
    this.savedOperators.set(operators);
    this.drafts.set(operators.map((o) => ({ ...o })));
    this.open.set(new Set(operators.filter((o) => o.enabled).map((o) => o.code)));
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    this.saved.set(null);
    try {
      await action();
    } catch (e) {
      this.error.set(errorMessage(e));
      // L'opérateur a pu être modifié ailleurs : on relit l'état enregistré, pour que le champ du code apparaisse s'il le faut
      this.savedOperators.set(await this.api.paymentOperators().catch(() => this.savedOperators()));
    } finally {
      this.busy.set(false);
    }
  }
}
