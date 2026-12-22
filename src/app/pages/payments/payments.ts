import { Component, computed, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AdminApi } from '../../core/admin-api';
import { AuthService, errorMessage } from '../../core/auth';
import { LiveService } from '../../core/live';
import { PaymentRow, PaymentStatus } from '../../core/payment-models';
import { AgoPipe, FcfaPipe, fcfa, phone } from '../../shared/format';
import { ReasonDialog } from '../../shared/reason-dialog';
import { PaymentOperators } from './payment-operators';

export { previewUssd } from './payment-operators';

const STATUSES: { value: PaymentStatus; label: string }[] = [
  { value: 'DECLARED', label: 'À vérifier' },
  { value: 'INITIATED', label: 'En cours' },
  { value: 'COMPLETED', label: 'Validés' },
  { value: 'REJECTED', label: 'Refusés' },
  { value: 'EXPIRED', label: 'Expirés' },
  { value: 'CANCELLED', label: 'Annulés' },
];

/**
 * Paiements Mobile Money des plans. L'artisan déclare « J'ai payé » ; un super admin retrouve le versement sur le compte
 * de l'opérateur, saisit le numéro du reçu, et le plan s'active. Le reste de l'équipe consulte.
 */
@Component({
  selector: 'app-payments',
  imports: [RouterLink, AgoPipe, FcfaPipe, ReasonDialog, PaymentOperators],
  styles: `
    .actions .btn + .btn {
      margin-left: 8px;
    }
  `,
  template: `
    <div class="page">
      <p class="page-intro">
        Plans payés depuis l’app. Validez seulement après avoir retrouvé le versement sur le compte
        Mobile Money de Bolodem.
      </p>
      @if (error()) {
        <div class="notice terra" role="alert">{{ error() }}</div>
      }
      @if (saved()) {
        <div class="notice green" role="status">{{ saved() }}</div>
      }

      <section class="card flush">
        <div class="card-header">
          <div class="card-title"><h2>Paiements</h2></div>
          <div class="card-toolbar">
            <div class="tabs" role="group" aria-label="Statut des paiements">
              @for (s of statuses; track s.value) {
                <button
                  type="button"
                  class="tab"
                  [class.on]="status() === s.value"
                  [attr.aria-pressed]="status() === s.value"
                  (click)="status.set(s.value)"
                >
                  {{ s.label }}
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
                  <th>Entreprise</th>
                  <th>Achat</th>
                  <th>Payé depuis</th>
                  <th>Reçu</th>
                  <th>Date</th>
                  @if (canEdit() && reviewable()) {
                    <th class="text-end">Action</th>
                  }
                </tr>
              </thead>
              <tbody>
                @for (r of rows(); track r.id) {
                  @let p = r.payment;
                  <tr>
                    <td>
                      <a class="cell-main" [routerLink]="['/providers', r.businessId]">{{ r.businessName }}</a>
                      <div class="cell-sub">{{ p.reference }}</div>
                    </td>
                    <td>
                      <div class="cell-main">{{ p.amountFcfa | fcfa }}</div>
                      <div class="cell-sub">Plan {{ p.planLabel }} · {{ p.months }} mois</div>
                    </td>
                    <td>
                      <div class="cell-main">{{ phoneLabel(p.payerPhone) }}</div>
                      <div class="cell-sub">{{ p.operatorLabel }} vers {{ p.receiverNumber }}</div>
                    </td>
                    <td>
                      {{ p.operatorReference || 'Non indiqué' }}
                      @if (p.rejectReason) {
                        <div class="cell-sub">{{ p.rejectReason }}</div>
                      }
                    </td>
                    <td>{{ p.reviewedAt || p.declaredAt || p.createdAt | ago }}</td>
                    @if (canEdit() && reviewable()) {
                      <td class="text-end actions">
                        <button type="button" class="btn small light-green" [disabled]="busy()" (click)="ask('confirm', r)">
                          Valider
                        </button>
                        @if (status() === 'DECLARED') {
                          <button type="button" class="btn small light" [disabled]="busy()" (click)="ask('reject', r)">
                            Refuser
                          </button>
                        }
                      </td>
                    }
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else if (!loading() && !error()) {
          <div class="empty">
            {{ status() === 'DECLARED' ? 'Aucun paiement à vérifier. Tout est à jour.' : 'Aucun paiement.' }}
          </div>
        }
      </section>

      <app-payment-operators />
    </div>

    @if (dialog(); as d) {
      @if (d.action === 'confirm') {
        <app-reason-dialog
          title="Valider ce paiement ?"
          [message]="summary(d.row)"
          fieldLabel="N° de transaction lu sur le compte Mobile Money de Bolodem"
          confirmLabel="Activer le plan"
          tone="green"
          [maxLength]="60"
          [busy]="busy()"
          (confirmed)="confirm(d.row, $event)"
          (cancelled)="dialog.set(null)"
        />
      } @else {
        <app-reason-dialog
          title="Refuser ce paiement ?"
          message="L’artisan reçoit ce motif et peut recommencer."
          confirmLabel="Refuser"
          [presets]="rejectReasons"
          [maxLength]="300"
          [busy]="busy()"
          (confirmed)="reject(d.row, $event)"
          (cancelled)="dialog.set(null)"
        />
      }
    }
  `,
})
export class PaymentsPage {
  private readonly api = inject(AdminApi);
  private readonly auth = inject(AuthService);

  protected readonly statuses = STATUSES;
  protected readonly rejectReasons = ['Aucun versement reçu', 'Montant incorrect', 'Reçu déjà utilisé'];
  protected readonly phoneLabel = phone;
  protected readonly canEdit = computed(() => this.auth.can('admin'));
  protected readonly status = signal<PaymentStatus>('DECLARED');
  /** Un versement peut arriver après l'expiration, l'annulation ou le refus : il reste validable. */
  protected readonly reviewable = computed(() => this.status() !== 'COMPLETED');
  protected readonly rows = signal<PaymentRow[]>([]);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly saved = signal<string | null>(null);
  protected readonly dialog = signal<{ action: 'confirm' | 'reject'; row: PaymentRow } | null>(null);

  constructor() {
    effect(() => void this.load(this.status()));
    inject(LiveService).on(['payments'], () => void this.load(this.status()));
  }

  protected ask(action: 'confirm' | 'reject', row: PaymentRow): void {
    this.saved.set(null);
    this.dialog.set({ action, row });
  }

  protected summary({ businessName, payment: p }: PaymentRow): string {
    return `${businessName} : ${fcfa(p.amountFcfa)} pour le plan ${p.planLabel}, ${p.months} mois. Référence ${p.reference}.`;
  }

  protected confirm(row: PaymentRow, receipt: string): Promise<void> {
    return this.review(() => this.api.confirmPayment(row.id, receipt), `Plan ${row.payment.planLabel} activé pour ${row.businessName}.`);
  }

  protected reject(row: PaymentRow, reason: string): Promise<void> {
    return this.review(() => this.api.rejectPayment(row.id, reason), `Paiement de ${row.businessName} refusé.`);
  }

  private async review(action: () => Promise<unknown>, done: string): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      await action();
      await this.load(this.status());
      this.saved.set(done);
    } catch (e) {
      // Déjà traité par un autre membre ? La liste rechargée le montre
      await this.load(this.status());
      this.error.set(errorMessage(e));
    } finally {
      this.dialog.set(null);
      this.busy.set(false);
    }
  }

  private async load(status: PaymentStatus): Promise<void> {
    this.loading.set(true);
    try {
      const rows = await this.api.payments(status);
      // Réponse d'un onglet quitté entre-temps : ignorée
      if (this.status() !== status) return;
      this.rows.set(rows);
      this.error.set(null);
    } catch (e) {
      if (this.status() !== status) return;
      this.rows.set([]);
      this.error.set(errorMessage(e));
    } finally {
      if (this.status() === status) this.loading.set(false);
    }
  }
}
