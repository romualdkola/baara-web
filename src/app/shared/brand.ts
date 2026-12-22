import { Component, input } from '@angular/core';

/**
 * Symbole de Bolodem : un « b » fait d'une main qui serre un manche d'outil, ses doigts croisés comme un pagne tissé.
 * Mêmes tracés que `design/logo/bolodem-symbole.svg` dans baara-mobile. Prend la couleur du texte ; décoratif,
 * c'est à l'élément qui le contient de porter le nom « Bolodem ».
 */
@Component({
  selector: 'app-brand-symbol',
  styles: ':host { display: inline-flex; flex: none; }',
  template: `
    <svg viewBox="0 0 290 440" [attr.height]="height()" [attr.width]="(height() * 290) / 440" aria-hidden="true" focusable="false">
      <g fill="currentColor">
        <path d="M24 0H44A24 24 0 0 1 68 24V128H0V24A24 24 0 0 1 24 0Z" />
        <path d="M30 146H200A30 30 0 0 1 200 206H30A30 30 0 0 1 30 146Z" />
        <path d="M0 224H68V284H0Z" />
        <path d="M30 302H260A30 30 0 0 1 260 362H30A30 30 0 0 1 30 302Z" />
        <path d="M0 380H68V416A24 24 0 0 1 44 440H24A24 24 0 0 1 0 416Z" />
        <path d="M116 380H200A30 30 0 0 1 200 440H116A30 30 0 0 1 116 380Z" />
      </g>
      <path fill="#f2b33d" d="M116 224H260A30 30 0 0 1 260 284H116A30 30 0 0 1 116 224Z" />
    </svg>
  `,
})
export class BrandSymbol {
  /** Hauteur en pixels, hampe comprise. */
  readonly height = input(40);
}

/** Le nom « bolodem » en lettres dessinées pour la marque, dans la couleur du texte. */
@Component({
  selector: 'app-brand-wordmark',
  styles: ':host { display: inline-flex; flex: none; }',
  template: `
    <svg viewBox="0 0 1084 190" [attr.height]="height()" [attr.width]="(height() * 1084) / 190" aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" stroke-width="34">
        <path d="M17 0V190M341 0V190M665 0V190M727 120H833A53 53 0 1 0 814.1 160.6M895 50V190M895 110A43 43 0 0 1 981 110V190M981 110A43 43 0 0 1 1067 110V190" />
        <circle cx="70" cy="120" r="53" />
        <circle cx="226" cy="120" r="53" />
        <circle cx="456" cy="120" r="53" />
        <circle cx="612" cy="120" r="53" />
      </g>
    </svg>
  `,
})
export class BrandWordmark {
  /** Hauteur en pixels, hampe du « b » comprise. */
  readonly height = input(24);
}
