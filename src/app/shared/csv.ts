/** Valeur d'une cellule : texte, nombre, booléen (Oui / Non) ou vide. */
export type CsvValue = string | number | boolean | null | undefined;

/**
 * Fichier CSV pour Excel en français : séparateur point-virgule, toutes les cellules entre guillemets,
 * marque d'ordre des octets pour que les accents s'affichent.
 */
export function toCsv(head: string[], rows: CsvValue[][]): string {
  const cell = (v: CsvValue) => {
    const text = v === null || v === undefined ? '' : typeof v === 'boolean' ? (v ? 'Oui' : 'Non') : String(v);
    return `"${text.replace(/"/g, '""')}"`;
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
