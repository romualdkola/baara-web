/** À afficher quand copyText échoue : la personne doit savoir que rien n'a été copié. */
export const COPY_FAILED = 'Copie impossible. Sélectionnez le texte et copiez-le à la main.';

/**
 * Copie un texte dans le presse-papiers. Renvoie false si le navigateur refuse (permission, page non sécurisée) :
 * ne jamais annoncer « Copié » sans ce retour.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
