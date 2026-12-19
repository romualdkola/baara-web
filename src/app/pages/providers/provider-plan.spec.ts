import { isActive } from './provider-plan';

describe('plan d’un prestataire', () => {
  const now = new Date('2026-12-20T12:00:00Z');

  it('ne propose d’arrêter qu’une période en cours', () => {
    expect(
      isActive({ startsAt: '2026-12-01T00:00:00Z', endsAt: '2027-01-01T00:00:00Z' }, now),
    ).toBe(true);
    expect(
      isActive({ startsAt: '2026-11-01T00:00:00Z', endsAt: '2026-12-01T00:00:00Z' }, now),
    ).toBe(false);
    // Renouvellement qui commence après la période en cours
    expect(
      isActive({ startsAt: '2027-01-01T00:00:00Z', endsAt: '2027-02-01T00:00:00Z' }, now),
    ).toBe(false);
  });
});
