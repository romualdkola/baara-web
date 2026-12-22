import { readRate } from './notifications';

describe('readRate', () => {
  it('arrondit la part des lecteurs', () => expect(readRate({ reads: 1, recipients: 3 })).toBe(33));
  it('vaut 0 sans destinataire', () => expect(readRate({ reads: 0, recipients: 0 })).toBe(0));
});
