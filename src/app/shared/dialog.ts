import { Component, input, output } from '@angular/core';

import { Icon } from './icon';
import { Modal } from './modal';

let dialogCount = 0;

/**
 * Fenêtre modale du back-office : un titre, un corps, des boutons d'action. Le comportement modal (focus gardé
 * dans la fenêtre, Échap, retour du focus) vient de la directive appModal.
 *
 * Le contenu va dans le corps ; les boutons d'action se placent dans un élément marqué dialogFooter. Pour choisir
 * l'élément qui reçoit le focus à l'ouverture, lui donner l'attribut autofocus (sinon : le bouton Fermer).
 * La fenêtre n'a pas d'état : l'écran l'affiche dans un @if et la retire quand elle émet closed.
 */
@Component({
  selector: 'app-dialog',
  imports: [Icon, Modal],
  // L'élément hôte ne prend aucune place : sans cela il compterait comme un enfant de plus dans les colonnes à intervalles
  host: { style: 'display: contents' },
  template: `
    <dialog appModal class="dialog" [class.wide]="wide()" [attr.aria-labelledby]="titleId"
      [persistent]="persistent()" (dismissed)="closed.emit()">
      <div class="dialog-header">
        <h2 [id]="titleId">{{ heading() }}</h2>
        <button type="button" class="btn icon small ghost" aria-label="Fermer" [disabled]="closeDisabled()" (click)="closed.emit()">
          <app-icon name="close" [size]="18" />
        </button>
      </div>
      <div class="dialog-body"><ng-content /></div>
      <div class="dialog-footer"><ng-content select="[dialogFooter]" /></div>
    </dialog>
  `,
})
export class Dialog {
  readonly heading = input.required<string>();
  readonly wide = input(false);
  /** Saisie longue à ne pas perdre : ni Échap ni un clic sur le fond ne ferment, seuls les boutons le font. */
  readonly persistent = input(false);
  /** Action en cours dont il faut attendre la réponse : le bouton Fermer est désactivé. */
  readonly closeDisabled = input(false);

  readonly closed = output<void>();

  protected readonly titleId = `dialog-title-${dialogCount++}`;
}
