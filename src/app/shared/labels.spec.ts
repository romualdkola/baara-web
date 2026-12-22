import { TARGET_TYPES, actionLabel, auditTargetName } from './labels';

const target = (targetType: string, targetId: number | null = null, targetLabel: string | null = null) => ({
  targetType,
  targetId,
  targetLabel,
});

describe('libellés du journal', () => {
  it.each([
    'PLAN_UPDATED',
    'QUOTA_RULE_ADDED',
    'QUOTA_RULE_REMOVED',
    'SUBSCRIPTION_GRANTED',
    'SUBSCRIPTION_ENDED',
    'TRADE_APPROVED',
    'PAYMENT_CONFIRMED',
    'PAYMENT_REJECTED',
    'PAYMENT_OPERATOR_UPDATED',
  ])('traduit l’action %s', (action) => {
    expect(actionLabel(action)).not.toBe(action);
  });

  it.each(['PLAN', 'QUOTA_RULE', 'BUSINESS', 'REPORT', 'PAYMENT_OPERATOR'])('traduit le type de cible %s', (type) => {
    expect(TARGET_TYPES[type]).toBeTruthy();
  });

  it('n’affiche jamais « n° null » pour une cible sans numéro', () => {
    expect(auditTargetName(target('QUOTA_RULE'))).toBe('Zone limitée');
    expect(auditTargetName(target('PLAN'))).toBe('Plan');
    expect(auditTargetName(target('INCONNU'))).toBe('INCONNU');
  });

  it('affiche le numéro quand il existe, au singulier', () => {
    expect(auditTargetName(target('QUOTA_RULE', 1))).toBe('Zone limitée n° 1');
    expect(auditTargetName(target('BUSINESS', 4))).toBe('Entreprise n° 4');
    expect(auditTargetName(target('REPORT', 2))).toBe('Signalement n° 2');
  });

  it('préfère le nom de la cible, et n’affiche pas de numéro pour une annonce ou la configuration', () => {
    expect(auditTargetName(target('ACCOUNT', 3, 'Awa'))).toBe('Awa');
    expect(auditTargetName(target('BROADCAST', 7))).toBe('Annonce');
    expect(auditTargetName(target('APP_CONFIG', 1))).toBe('Configuration de l’app');
  });
});
