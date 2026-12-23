import { afterNextRender, Component, DestroyRef, ElementRef, inject, input, output, viewChild } from '@angular/core';

import { Icon } from './icon';

let dialogCount = 0;

/**
 * Fenêtre modale du back-office, bâtie sur <dialog> ouvert par showModal() : le navigateur garde le focus dedans,
 * rend le reste de la page inerte et ferme sur Échap. À la fermeture, le focus revient au bouton qui l'a ouverte.
 *
 * Le contenu va dans le corps ; les boutons d'action se placent dans un élément marqué dialogFooter. Pour choisir
 * l'élément qui reçoit le focus à l'ouverture, lui donner l'attribut autofocus (sinon : le bouton Fermer).
 * La fenêtre n'a pas d'état : l'écran l'affiche dans un @if et la retire quand elle émet closed.
 */
@Component({
  selector: 'app-dialog',
  imports: [Icon],
  // L'élément hôte ne prend aucune place : sans cela il compterait comme un enfant de plus dans les colonnes à intervalles
  host: { style: 'display: contents' },
  template: `
    <!-- <dialog> ouvert par showModal() reçoit le focus de lui-même ; le clic sur le fond double la touche Échap -->
    <!-- eslint-disable-next-line @angular-eslint/template/interactive-supports-focus -->
    <dialog #panel class="dialog" [class.wide]="wide()" [attr.aria-labelledby]="titleId"
      (keydown.escape)="onEscape($event)" (cancel)="onCancel($event)" (close)="onNativeClose()" (click)="onClick($event)">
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
  private readonly panel = viewChild.required<ElementRef<HTMLDialogElement>>('panel');

  constructor() {
    const opener = document.activeElement;
    afterNextRender(() => this.panel().nativeElement.showModal());
    inject(DestroyRef).onDestroy(() => {
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    });
  }

  /** Fenêtre persistante : la touche Échap est retenue à la source, le navigateur ne demande alors aucune fermeture. */
  protected onEscape(event: Event): void {
    if (this.persistent()) event.preventDefault();
  }

  /** Demande de fermeture venue d'ailleurs que du clavier (geste retour d'un téléphone). */
  protected onCancel(event: Event): void {
    if (this.persistent()) event.preventDefault();
  }

  /** Le navigateur a fermé la fenêtre (Échap) : l'écran doit la retirer, sauf si elle est persistante. */
  protected onNativeClose(): void {
    // Filet de sécurité : un navigateur peut fermer à la seconde demande même si la première a été refusée
    if (this.persistent()) this.panel().nativeElement.showModal();
    else this.closed.emit();
  }

  /** Un clic sur le fond atteint <dialog> lui-même ; un clic dans la fenêtre atteint l'un de ses enfants. */
  protected onClick(event: MouseEvent): void {
    if (!this.persistent() && event.target === this.panel().nativeElement) this.closed.emit();
  }
}
