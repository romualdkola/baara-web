import { Component, input } from '@angular/core';

/**
 * Symbole de Baara : un « b » en antilope ciwara, dont la crinière dentée entoure un soleil.
 * Mêmes tracés que `design/logo/baara-symbole.svg` dans baara-mobile. Prend la couleur du texte ; décoratif,
 * c'est à l'élément qui le contient de porter le nom « Baara ».
 */
@Component({
  selector: 'app-brand-symbol',
  styles: ':host { display: inline-flex; flex: none; }',
  template: `
    <svg viewBox="76 34 322 426" [attr.height]="height()" [attr.width]="(height() * 322) / 426" aria-hidden="true" focusable="false">
      <g fill="currentColor">
        <path d="M148 448V214C148 120 206 52 318 34C244 80 204 134 204 214V448A12 12 0 0 1 192 460H160A12 12 0 0 1 148 448Z" />
        <path d="M220 206C222 146 262 106 340 96C292 124 268 156 264 200C248 200 234 202 220 206Z" />
        <path d="M156 186L84 276Q76 288 86 298L94 306Q104 314 116 306L156 278Z" />
        <path fill-rule="evenodd" d="M276 216A122 122 0 0 1 276 460H190V426H276A88 88 0 0 0 276 250H190V216Z" />
        <path d="M282.6 244.2L293.6 283.8L325.8 258.3Z" />
        <path d="M336.4 266L322.1 304.5L363.2 302.8Z" />
        <path d="M367.2 315.3L333 338L367.2 360.7Z" />
        <path d="M363.2 373.2L322.1 371.5L336.4 410Z" />
        <path d="M325.8 417.7L293.6 392.2L282.6 431.8Z" />
      </g>
      <circle cx="270" cy="338" r="31" fill="#f2b33d" />
    </svg>
  `,
})
export class BrandSymbol {
  /** Hauteur en pixels, cornes comprises. */
  readonly height = input(40);
}

/** Le nom « baara » en lettres dessinées pour la marque, dans la couleur du texte. */
@Component({
  selector: 'app-brand-wordmark',
  styles: ':host { display: inline-flex; flex: none; }',
  template: `
    <svg viewBox="0 0 718 190" [attr.height]="height()" [attr.width]="(height() * 718) / 190" aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" stroke-width="34">
        <path d="M17 0V190M283 50V190M443 50V190M497 50V190M497 126A59 59 0 0 1 556 67H563M701 50V190" />
        <circle cx="70" cy="120" r="53" />
        <circle cx="230" cy="120" r="53" />
        <circle cx="390" cy="120" r="53" />
        <circle cx="648" cy="120" r="53" />
      </g>
    </svg>
  `,
})
export class BrandWordmark {
  /** Hauteur en pixels, hampe du « b » comprise. */
  readonly height = input(24);
}
