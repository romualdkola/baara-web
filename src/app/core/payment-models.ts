/** Paiements des plans par Mobile Money, déclarés par les artisans et validés par l'équipe. */
export type PaymentStatus = 'INITIATED' | 'DECLARED' | 'COMPLETED' | 'REJECTED' | 'CANCELLED' | 'EXPIRED';

export interface PaymentView {
  reference: string;
  planCode: string;
  planLabel: string;
  months: number;
  amountFcfa: number;
  operator: string;
  operatorLabel: string;
  payerPhone: string | null;
  receiverNumber: string;
  ussdCode: string;
  status: PaymentStatus;
  operatorReference: string | null;
  rejectReason: string | null;
  createdAt: string;
  expiresAt: string;
  declaredAt: string | null;
  reviewedAt: string | null;
}

export interface PaymentRow {
  id: number;
  businessId: number;
  businessName: string;
  payerName: string | null;
  payment: PaymentView;
}

/** Compte Mobile Money de Bolodem chez un opérateur. */
export interface PaymentOperator {
  code: string;
  label: string;
  receiverNumber: string | null;
  ussdTemplate: string;
  enabled: boolean;
}

/** totpCode : code de double authentification du moment, exigé par l'API dès que la destination de l'argent change. */
export type PaymentOperatorChanges = Partial<Pick<PaymentOperator, 'ussdTemplate' | 'enabled'>> & {
  receiverNumber?: string;
  totpCode?: string;
};
