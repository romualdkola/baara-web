import { AdminCountry } from '../../core/models';
import { filterCountries } from './cities';

const country = (id: number, name: string, ...cities: string[]): AdminCountry => ({
  id,
  code: 'XX',
  name,
  active: true,
  cities: cities.map((c, i) => ({ id: id * 10 + i, name: c, active: true, requestCount: 0 })),
});
const all = [country(1, 'Burkina Faso', 'Ouagadougou', 'Dédougou'), country(2, 'Bénin', 'Cotonou')];

describe('filterCountries', () => {
  it('garde tout sans recherche', () => expect(filterCountries(all, '  ')).toEqual(all));

  it('trouve une ville sans tenir compte des accents, sans modifier la liste', () => {
    const found = filterCountries(all, 'dedou');
    expect(found.map((c) => c.cities.map((v) => v.name))).toEqual([['Dédougou']]);
    expect(all[0].cities).toHaveLength(2);
  });

  it('garde toutes les villes d’un pays trouvé par son nom', () => {
    expect(filterCountries(all, 'benin')).toEqual([all[1]]);
  });
});
