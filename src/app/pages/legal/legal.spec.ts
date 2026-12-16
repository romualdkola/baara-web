import { draftProblems } from './legal';

describe('textes légaux', () => {
  it('accepte une version complète', () => {
    expect(
      draftProblems({ kind: 'TERMS', title: 'Conditions', summary: '', content: 'Article 1' }),
    ).toEqual([]);
  });

  it('refuse un titre ou un texte vides', () => {
    expect(draftProblems({ kind: 'PRIVACY', title: ' ', summary: '', content: '' })).toEqual([
      'Donnez un titre au texte.',
      'Le texte est vide.',
    ]);
  });
});
