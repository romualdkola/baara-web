import { sparkline } from './sparkline';

describe('sparkline', () => {
  it('relie les points, le maximum en haut du cadre', () => {
    expect(sparkline([0, 4], 100, 50)!.line).toBe('M0,50 C50,50 50,0 100,0');
  });

  it('ferme l’aire sur le bas du cadre', () => {
    expect(sparkline([1, 1], 100, 50)!.area).toMatch(/L100,50 L0,50 Z$/);
  });

  it('reste à plat en bas quand tout est à zéro', () => {
    expect(sparkline([0, 0], 100, 50)!.line).toBe('M0,50 C50,50 50,50 100,50');
  });

  it('ne trace rien avec moins de deux points', () => {
    expect(sparkline([], 100, 50)).toBeNull();
    expect(sparkline([3], 100, 50)).toBeNull();
  });
});
