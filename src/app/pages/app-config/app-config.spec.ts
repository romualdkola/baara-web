import { compareVersions, problems } from './app-config-draft';

const draft = {
  minVersion: '1.0.0',
  latestVersion: '',
  maintenance: false,
  maintenanceMessage: '',
  androidStoreUrl: '',
  iosStoreUrl: '',
};

describe('configuration de l’app', () => {
  it('compare les versions chiffre par chiffre, comme l’API et l’app', () => {
    expect(compareVersions('1.10.0', '1.9.9')).toBe(1);
    expect(compareVersions('1.2', '1.2.0')).toBe(0);
    expect(compareVersions('2.0.0', '10.0.0')).toBe(-1);
  });

  it('accepte une configuration correcte', () => {
    expect(
      problems({ ...draft, latestVersion: '1.2.0', androidStoreUrl: 'https://play.google.com/x' }),
    ).toEqual([]);
  });

  it('refuse les versions mal écrites ou dans le désordre, et les liens non sécurisés', () => {
    expect(problems({ ...draft, minVersion: 'v2' })).toEqual([
      'La version minimale doit ressembler à 1.4.2.',
    ]);
    expect(problems({ ...draft, minVersion: '2.0.0', latestVersion: '1.9.0' })).toEqual([
      'La dernière version ne peut pas précéder la version minimale.',
    ]);
    expect(problems({ ...draft, iosStoreUrl: 'http://apps.apple.com/x' })).toEqual([
      'Le lien App Store doit commencer par https://.',
    ]);
  });
});
