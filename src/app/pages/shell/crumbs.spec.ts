import { buildCrumbs, firstSegment, sectionOf } from './crumbs';

describe('fil d’Ariane', () => {
  it('ne retient que le premier segment de l’adresse', () => {
    expect(firstSegment('/')).toBe('/');
    expect(firstSegment('/providers')).toBe('/providers');
    expect(firstSegment('/providers/12')).toBe('/providers');
    expect(firstSegment('/requests?stage=OPEN')).toBe('/requests');
    expect(firstSegment('/clients#haut')).toBe('/clients');
  });

  it('retrouve la rubrique du menu d’un écran', () => {
    expect(sectionOf('/')).toBe('Pilotage');
    expect(sectionOf('/providers/12')).toBe('Comptes');
    expect(sectionOf('/verifications?q=x')).toBe('Modération');
    expect(sectionOf('/inconnu')).toBeNull();
  });

  it('présente le tableau de bord comme l’accueil', () => {
    expect(buildCrumbs('/', 'Tableau de bord · Bolodem')).toEqual([
      { label: 'Accueil', link: '/' },
      { label: 'Tableau de bord' },
    ]);
  });

  it('place un écran du menu sous sa rubrique', () => {
    expect(buildCrumbs('/providers', 'Prestataires · Bolodem')).toEqual([
      { label: 'Accueil', link: '/' },
      { label: 'Comptes' },
      { label: 'Prestataires', link: '/providers' },
    ]);
  });

  it('ajoute la fiche ouverte, sans « · Bolodem »', () => {
    expect(buildCrumbs('/providers/12?onglet=avis', 'Prestataire · Bolodem')).toEqual([
      { label: 'Accueil', link: '/' },
      { label: 'Comptes' },
      { label: 'Prestataires', link: '/providers' },
      { label: 'Prestataire' },
    ]);
  });

  it('garde la recherche d’une liste hors du fil', () => {
    expect(buildCrumbs('/requests?stage=OPEN', 'Demandes et missions · Bolodem').at(-1)).toEqual({
      label: 'Demandes et missions',
      link: '/requests',
    });
  });

  it('reste lisible pour une adresse hors du menu', () => {
    expect(buildCrumbs('/inconnu/3', 'Ailleurs · Bolodem')).toEqual([{ label: 'Accueil', link: '/' }, { label: 'Ailleurs' }]);
    expect(buildCrumbs('/inconnu/3', '')).toEqual([{ label: 'Accueil', link: '/' }]);
  });
});
