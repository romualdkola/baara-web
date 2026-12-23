import { NAV, NavSection } from './nav';

export interface Crumb {
  label: string;
  link?: string;
}

/** Adresse sans recherche ni ancre : « /providers/12?onglet=avis » donne « /providers/12 ». */
function pathOf(url: string): string {
  return url.split(/[?#]/)[0];
}

/** Premier segment de l'adresse, celui d'un écran du menu : « /providers/12 » donne « /providers ». */
export function firstSegment(url: string): string {
  return '/' + (pathOf(url).split('/')[1] ?? '');
}

function sectionFor(first: string): NavSection | undefined {
  return NAV.find((s) => s.items.some((i) => i.path === first));
}

/** Rubrique du menu à laquelle appartient l'écran ouvert ; null hors du menu. */
export function sectionOf(url: string): string | null {
  return sectionFor(firstSegment(url))?.title ?? null;
}

/** Fil d'Ariane : rubrique du menu, écran, puis la fiche ouverte (titre de la route, sans « · Bolodem »). */
export function buildCrumbs(url: string, routeTitle: string): Crumb[] {
  const first = firstSegment(url);
  if (first === '/') return [{ label: 'Accueil', link: '/' }, { label: 'Tableau de bord' }];

  const pageTitle = routeTitle.replace(/\s*·\s*Bolodem$/, '');
  const section = sectionFor(first);
  const item = section?.items.find((i) => i.path === first);
  const crumbs: Crumb[] = [{ label: 'Accueil', link: '/' }];
  if (section && section.title !== 'Pilotage') crumbs.push({ label: section.title });
  if (item) crumbs.push({ label: item.label, link: item.path });
  if (pathOf(url) !== first && pageTitle) crumbs.push({ label: pageTitle });
  return crumbs;
}
