import { TestBed } from '@angular/core/testing';

import { AdminApi } from '../../core/admin-api';
import { AuthService } from '../../core/auth';
import { AdminCountry } from '../../core/models';
import { CitiesPage, filterCountries } from './cities';

const country = (id: number, name: string, ...cities: string[]): AdminCountry => ({
  id,
  code: 'XX',
  name,
  dialCode: '+226',
  active: true,
  signupOpen: true,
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

describe('CitiesPage', () => {
  it('ferme les inscriptions d’un pays sans masquer ses villes', async () => {
    const updateCountry = vi.fn(async () => [{ ...all[0], signupOpen: false }]);
    TestBed.configureTestingModule({
      providers: [
        { provide: AdminApi, useValue: { adminCountries: async () => all, updateCountry } },
        { provide: AuthService, useValue: { can: () => true } },
      ],
    });
    const fixture = TestBed.createComponent(CitiesPage);
    await fixture.whenStable();
    const button = () =>
      (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('[aria-label="Inscriptions ouvertes : Burkina Faso"]')!;
    expect(button().getAttribute('aria-checked')).toBe('true');

    button().click();
    await fixture.whenStable();

    expect(updateCountry).toHaveBeenCalledWith(1, { signupOpen: false });
    expect(button().getAttribute('aria-checked')).toBe('false');
  });
});
