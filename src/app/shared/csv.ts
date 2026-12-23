/** Valeur d'une cellule : texte, nombre, booléen (Oui / Non) ou vide. */
export type CsvValue = string | number | boolean | null | undefined;

/** Début de formule pour un tableur, espaces de tête compris ; les signes pleine chasse y sont lus comme les autres. */
const FORMULA_START = /^\s*[=+\-@＝＋－＠]/;
/** Signe suivi seulement de chiffres et de ponctuation : un nombre ou un téléphone, sans rien à exécuter. */
const SIGNED_NUMBER = /^\s*[+-][\d\s().]*$/;
/**
 * Formule logée après un séparateur à l'intérieur d'un texte : ouverte avec la virgule comme séparateur, la suite du
 * texte deviendrait une cellule à part.
 */
const FORMULA_AFTER_SEPARATOR = /([,;\t\r\n]\s*)(?=[=@＝＠]|[+\-＋－]\S)/g;

/**
 * Un nom ou un message saisi par un utilisateur peut commencer par « = » : ouvert dans un tableur, il serait exécuté
 * comme une formule, capable d'envoyer d'autres cellules à l'extérieur. Une apostrophe devant le fait lire comme du texte.
 */
function neutralize(text: string): string {
  // Les espaces de tête sont mis de côté : l'apostrophe du début les couvre déjà
  const lead = /^\s*/.exec(text)?.[0] ?? '';
  const inside = lead + text.slice(lead.length).replace(FORMULA_AFTER_SEPARATOR, "$1'");
  return FORMULA_START.test(text) && !SIGNED_NUMBER.test(text) ? `'${inside}` : inside;
}

/**
 * Fichier CSV pour Excel en français : séparateur point-virgule, toutes les cellules entre guillemets,
 * marque d'ordre des octets pour que les accents s'affichent. Les textes qui ressemblent à une formule sont neutralisés.
 */
export function toCsv(head: string[], rows: CsvValue[][]): string {
  const cell = (v: CsvValue) => {
    const text = v === null || v === undefined ? '' : typeof v === 'boolean' ? (v ? 'Oui' : 'Non') : String(v);
    return `"${(typeof v === 'string' ? neutralize(text) : text).replace(/"/g, '""')}"`;
  };
  return '﻿' + [head, ...rows].map((line) => line.map(cell).join(';')).join('\r\n');
}

/** Date ISO réduite au jour (AAAA-MM-JJ), lisible et triable dans un tableur. */
export function csvDay(value: string | null | undefined): string {
  return value ? value.slice(0, 10) : '';
}

/** Télécharge un CSV nommé « <nom>-AAAA-MM-JJ.csv ». */
export function downloadCsv(name: string, head: string[], rows: CsvValue[][]): void {
  const blob = new Blob([toCsv(head, rows)], { type: 'text/csv;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `${name}-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
}
