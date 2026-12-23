import { Directive, ElementRef, inject } from '@angular/core';

/** Éléments qui traitent eux-mêmes un clic : la ligne ne s'en mêle pas. */
const OWN_CLICK = 'a, button, input, select, textarea, label';

/**
 * Ligne de tableau qui ouvre une fiche. L'accès véritable est le lien posé dans la ligne (le nom, le titre) : il se
 * suit au clavier, s'annonce aux lecteurs d'écran et s'ouvre dans un nouvel onglet. Un clic ailleurs dans la ligne
 * suit ce même lien, pour le confort de la souris.
 */
@Directive({
  selector: 'tr[appRowLink]',
  host: { class: 'clickable', '(click)': 'follow($event)' },
})
export class RowLink {
  private readonly row = inject<ElementRef<HTMLTableRowElement>>(ElementRef);

  protected follow(event: MouseEvent): void {
    // Ctrl, ⌘ ou Maj + clic demandent un nouvel onglet ou une nouvelle fenêtre : seul un clic sur le lien sait le faire
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (event.target instanceof Element && event.target.closest(OWN_CLICK)) return;
    this.row.nativeElement.querySelector<HTMLAnchorElement>('a[href]')?.click();
  }
}
