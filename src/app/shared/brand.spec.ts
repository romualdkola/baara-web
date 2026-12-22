import { TestBed } from '@angular/core/testing';

import { BrandSymbol, BrandWordmark } from './brand';

describe('Logo Baara', () => {
  it.each([
    { name: 'symbole', type: BrandSymbol, ratio: 322 / 426 },
    { name: 'nom', type: BrandWordmark, ratio: 718 / 190 },
  ])('garde les proportions du $name et le cache aux lecteurs d’écran', async ({ type, ratio }) => {
    const fixture = TestBed.createComponent<BrandSymbol | BrandWordmark>(type);
    fixture.componentRef.setInput('height', 100);

    await fixture.whenStable();

    const svg = (fixture.nativeElement as HTMLElement).querySelector('svg')!;
    expect(svg.getAttribute('height')).toBe('100');
    expect(Number(svg.getAttribute('width'))).toBeCloseTo(100 * ratio);
    expect(svg.getAttribute('aria-hidden')).toBe('true');
  });
});
