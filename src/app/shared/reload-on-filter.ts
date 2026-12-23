import { effect } from '@angular/core';

/** Attente après la dernière lettre d'une recherche, pour ne pas interroger l'API à chaque touche. */
const TYPING_DELAY_MS = 250;

/**
 * Relit une liste quand son filtre change, jusqu'à la fermeture de l'écran. Un changement d'onglet part tout de
 * suite ; une recherche en cours de frappe attend la dernière lettre. À appeler dans un constructeur.
 */
export function reloadOnFilter<F extends { q: string }>(filter: () => F, load: (filter: F) => void): void {
  effect((onCleanup) => {
    const current = filter();
    const timer = setTimeout(() => load(current), current.q ? TYPING_DELAY_MS : 0);
    onCleanup(() => clearTimeout(timer));
  });
}
