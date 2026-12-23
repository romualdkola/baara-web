import { afterNextRender, DestroyRef, Directive, ElementRef, inject, input, output } from '@angular/core';

/**
 * Ouvre un <dialog> en fenêtre modale du navigateur (showModal) : le focus reste dedans, le reste de la page est
 * inerte, Échap ferme. À la fermeture, le focus revient à l'élément qui avait le focus à l'ouverture.
 *
 * La directive n'a pas d'état : l'écran affiche le <dialog> dans un @if et le retire quand elle émet dismissed
 * (Échap, clic sur le fond). Pour choisir l'élément qui reçoit le focus à l'ouverture, lui donner l'attribut
 * autofocus.
 */
@Directive({
  selector: 'dialog[appModal]',
  host: {
    '(keydown.escape)': 'onEscape($event)',
    '(cancel)': 'onCancel($event)',
    '(close)': 'onNativeClose()',
    '(click)': 'onClick($event)',
  },
})
export class Modal {
  /** Saisie longue à ne pas perdre : ni Échap ni un clic sur le fond ne ferment. */
  readonly persistent = input(false);

  readonly dismissed = output<void>();

  private readonly panel = inject<ElementRef<HTMLDialogElement>>(ElementRef).nativeElement;

  constructor() {
    const opener = document.activeElement;
    afterNextRender(() => this.panel.showModal());
    inject(DestroyRef).onDestroy(() => {
      // Sans défilement : si la page a bougé depuis l'ouverture, elle ne doit pas revenir d'un coup à cet élément
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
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
    if (this.persistent()) this.panel.showModal();
    else this.dismissed.emit();
  }

  /** Un clic sur le fond atteint <dialog> lui-même ; un clic dans la fenêtre atteint l'un de ses enfants. */
  protected onClick(event: MouseEvent): void {
    if (!this.persistent() && event.target === this.panel) this.dismissed.emit();
  }
}
