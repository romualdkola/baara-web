import { limitLabel, zoneLabel } from './plans';

describe('plans des artisans', () => {
  it('écrit la limite d’un plan en clair', () => {
    expect(limitLabel(null)).toBe('Propositions illimitées');
    expect(limitLabel(1)).toBe('1 proposition par mois');
    expect(limitLabel(5)).toBe('5 propositions par mois');
  });

  it('écrit une zone limitée en clair', () => {
    expect(zoneLabel({ city: 'Ouagadougou', trade: 'Plomberie' })).toBe('Plomberie à Ouagadougou');
    expect(zoneLabel({ city: 'Abidjan', trade: null })).toBe('Tous les métiers à Abidjan');
    expect(zoneLabel({ city: null, trade: 'Couture' })).toBe('Couture, dans toutes les villes');
    expect(zoneLabel({ city: null, trade: null })).toBe('Tous les métiers, dans toutes les villes');
  });
});
