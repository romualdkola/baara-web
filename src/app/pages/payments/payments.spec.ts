import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AdminApi } from '../../core/admin-api';
import { AuthService } from '../../core/auth';
import { PaymentOperator, PaymentRow } from '../../core/payment-models';
import { moneyChangeNotice, redirectsMoney } from './payment-operators';
import { PaymentsPage, previewUssd } from './payments';

const row = (status: PaymentRow['payment']['status']): PaymentRow => ({
  id: 7,
  businessId: 3,
  businessName: 'Atelier Awa',
  payerName: 'Awa',
  payment: {
    reference: 'BA-TEST2345',
    planCode: 'PRO',
    planLabel: 'Pro',
    months: 3,
    amountFcfa: 15000,
    operator: 'ORANGE_MONEY',
    operatorLabel: 'Orange Money',
    payerPhone: '+22676123456',
    receiverNumber: '70000001',
    ussdCode: '*144*10*70000001*15000#',
    status,
    operatorReference: 'PP123',
    rejectReason: null,
    createdAt: '2026-12-22T10:00:00Z',
    expiresAt: '2026-12-22T10:30:00Z',
    declaredAt: '2026-12-22T10:05:00Z',
    reviewedAt: null,
  },
});

const orange: PaymentOperator = {
  code: 'ORANGE_MONEY',
  label: 'Orange Money',
  receiverNumber: null,
  ussdTemplate: '*144*10*{receiver}*{amount}#',
  enabled: false,
};

async function open(admin: boolean) {
  const confirmed: unknown[] = [];
  const api = {
    payments: async () => [row('DECLARED')],
    paymentOperators: async () => [orange],
    confirmPayment: async (...args: unknown[]) => void confirmed.push(args),
  };
  TestBed.configureTestingModule({
    imports: [PaymentsPage],
    providers: [
      provideRouter([]),
      { provide: AdminApi, useValue: api },
      { provide: AuthService, useValue: { can: () => admin } },
    ],
  });
  const fixture = TestBed.createComponent(PaymentsPage);
  const settle = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  await settle();
  const root = fixture.nativeElement as HTMLElement;
  const button = (label: string) => [...root.querySelectorAll('button')].filter((b) => b.textContent?.trim() === label);
  return { root, button, settle, confirmed };
}

describe('paiements des plans', () => {
  it('montre le code composé par l’artisan', () => {
    expect(previewUssd('*144*10*{receiver}*{amount}#', '70000001')).toBe('*144*10*70000001*5000#');
    expect(previewUssd('*555#', null)).toBe('*555#');
  });

  it('demande le numéro du reçu avant d’activer le plan', async () => {
    const page = await open(true);
    page.button('Valider')[0].click();
    await page.settle();
    const submit = page.button('Activer le plan')[0];
    expect(submit.disabled).toBe(true);
    const field = page.root.querySelector('textarea')!;
    field.value = ' PP123 ';
    field.dispatchEvent(new Event('input'));
    await page.settle();
    expect(submit.disabled).toBe(false);
    submit.click();
    await page.settle();
    expect(page.confirmed).toEqual([[7, 'PP123']]);
  });

  it('laisse le reste de l’équipe consulter sans valider ni changer les numéros', async () => {
    const page = await open(false);
    expect(page.root.textContent).toContain('BA-TEST2345');
    expect(page.button('Valider')).toHaveLength(0);
    expect(page.button('Enregistrer')).toHaveLength(0);
  });
});

describe('redirectsMoney', () => {
  const saved = { code: 'ORANGE_MONEY', label: 'Orange Money', receiverNumber: '70000001', ussdTemplate: '*144*10*{receiver}*{amount}#', enabled: true };

  it('demande un code quand le numéro ou le code à composer change', () => {
    expect(redirectsMoney(saved, { ...saved, receiverNumber: '70000002' })).toBe(true);
    expect(redirectsMoney(saved, { ...saved, ussdTemplate: '*555#' })).toBe(true);
  });

  it('demande un code pour rouvrir un opérateur, pas pour le fermer', () => {
    expect(redirectsMoney({ ...saved, enabled: false }, saved)).toBe(true);
    expect(redirectsMoney(saved, { ...saved, enabled: false })).toBe(false);
  });

  it('ne demande rien quand rien ne change, espaces de saisie mis à part', () => {
    expect(redirectsMoney(saved, { ...saved })).toBe(false);
    expect(redirectsMoney(saved, { ...saved, receiverNumber: ' 70000001 ', ussdTemplate: ' *144*10*{receiver}*{amount}# ' })).toBe(false);
    expect(redirectsMoney({ ...saved, receiverNumber: null }, { ...saved, receiverNumber: '' })).toBe(false);
  });
});

describe('moneyChangeNotice', () => {
  const saved = { code: 'ORANGE_MONEY', label: 'Orange Money', receiverNumber: '70000001', ussdTemplate: '*144*10*{receiver}*{amount}#', enabled: false };

  it('rappelle l’ancien et le nouveau numéro quand il change', () => {
    expect(moneyChangeNotice(saved, { ...saved, receiverNumber: '70000002' })).toContain('70000001 → 70000002');
    expect(moneyChangeNotice({ ...saved, receiverNumber: null }, saved)).toContain('aucun numéro → 70000001');
  });

  it('ne présente pas une réouverture comme un changement de numéro', () => {
    const notice = moneyChangeNotice(saved, { ...saved, enabled: true });
    expect(notice).toContain('Vous rouvrez cet opérateur');
    expect(notice).toContain('70000001');
    expect(notice).not.toContain('→');
  });

  it('dit que seul le code à composer change', () => {
    expect(moneyChangeNotice(saved, { ...saved, ussdTemplate: '*555#' })).toContain('le code que les artisans composent');
  });
});
