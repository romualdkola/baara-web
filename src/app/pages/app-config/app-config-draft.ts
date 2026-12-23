import { AppConfig } from '../../core/models';

const VERSION = /^\d{1,3}(\.\d{1,3}){0,2}$/;

/** Compare deux versions « 1.4.2 » chiffre par chiffre (une partie absente vaut 0), comme l'API et l'app. */
export function compareVersions(a: string, b: string): number {
  const x = a.split('.').map(Number);
  const y = b.split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d !== 0) return Math.sign(d);
  }
  return 0;
}

/** Formulaire : les champs facultatifs vides valent une chaîne vide (effacés côté API). */
export interface Draft {
  minVersion: string;
  latestVersion: string;
  maintenance: boolean;
  maintenanceMessage: string;
  androidStoreUrl: string;
  iosStoreUrl: string;
}

export function draftOf(c: AppConfig): Draft {
  return {
    minVersion: c.minVersion,
    latestVersion: c.latestVersion ?? '',
    maintenance: c.maintenance,
    maintenanceMessage: c.maintenanceMessage ?? '',
    androidStoreUrl: c.androidStoreUrl ?? '',
    iosStoreUrl: c.iosStoreUrl ?? '',
  };
}

/** Problèmes de saisie, dans l'ordre du formulaire ; vide si tout est bon. */
export function problems(d: Draft): string[] {
  const out: string[] = [];
  if (!VERSION.test(d.minVersion.trim())) out.push('La version minimale doit ressembler à 1.4.2.');
  const latest = d.latestVersion.trim();
  if (latest && !VERSION.test(latest)) out.push('La dernière version doit ressembler à 1.4.2.');
  else if (
    latest &&
    VERSION.test(d.minVersion.trim()) &&
    compareVersions(latest, d.minVersion.trim()) < 0
  )
    out.push('La dernière version ne peut pas précéder la version minimale.');
  for (const [label, url] of [
    ['Play Store', d.androidStoreUrl],
    ['App Store', d.iosStoreUrl],
  ]) {
    if (url.trim() && !url.trim().startsWith('https://'))
      out.push(`Le lien ${label} doit commencer par https://.`);
  }
  return out;
}
