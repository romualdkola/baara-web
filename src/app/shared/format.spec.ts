import { ago, fcfa, initials, phone, rating } from './format';
import { badge } from './labels';

describe('affichage', () => {
  it('écrit les montants en FCFA à la française', () => {
    expect(fcfa(15000).replace(/\s/g, ' ')).toBe('15 000 FCFA');
    expect(fcfa(null)).toBe('—');
  });

  it('écrit les notes avec une virgule', () => {
    expect(rating(4.85)).toBe('4,9');
    expect(rating(5)).toBe('5');
    expect(rating(null)).toBe('—');
  });

  it('dit depuis quand', () => {
    const minutesAgo = (m: number) => new Date(Date.now() - m * 60000).toISOString();
    expect(ago(minutesAgo(0))).toBe('à l’instant');
    expect(ago(minutesAgo(8))).toBe('il y a 8 min');
    expect(ago(minutesAgo(5 * 60))).toBe('il y a 5 h');
    expect(ago(minutesAgo(26 * 60))).toBe('hier');
    expect(ago(minutesAgo(3 * 24 * 60))).toBe('il y a 3 jours');
  });

  it('écrit les numéros burkinabè par paires', () => {
    expect(phone('+22670123456')).toBe('+226 70 12 34 56');
    expect(phone('+226 70 12 34 56')).toBe('+226 70 12 34 56');
  });

  it('garde l’affichage des anciens comptes ivoiriens et laisse les autres numéros tels quels', () => {
    expect(phone('+2250712345678')).toBe('+225 07 12 34 56 78');
    expect(phone('+33612345678')).toBe('+33612345678');
    expect(phone('+2267012345')).toBe('+2267012345');
    expect(phone('deleted-12')).toBe('deleted-12');
    expect(phone(null)).toBe('—');
  });

  it('prend les initiales des deux premiers mots', () => {
    expect(initials('Moussa Diallo Traoré')).toBe('MD');
    expect(initials(null)).toBe('?');
  });

  it('traduit les statuts de l’API', () => {
    expect(badge('provider', 'APPROVED')).toEqual({ label: 'Vérifié', tone: 'green' });
    expect(badge('request', 'OFFERS_RECEIVED').label).toBe('Propositions reçues');
    expect(badge('report', 'DISMISSED').label).toBe('Classé sans suite');
    expect(badge('account', 'DELETED').label).toBe('Supprimé');
    // Un statut inconnu reste lisible plutôt que de casser l'écran
    expect(badge('mission', 'NOUVEAU')).toEqual({ label: 'NOUVEAU', tone: '' });
  });
});
