import { Right } from '../../core/auth';

/** Rubriques et écrans du menu, partagés par le menu latéral, le fil d'Ariane et la palette ⌘K. */
export interface NavItem {
  path: string;
  label: string;
  icon: string;
  count?: 'pending' | 'reports' | 'support' | 'payments';
  /** Autres mots qui mènent à l'écran dans la palette. */
  keywords?: string;
  /** Faux : écran absent du menu latéral (il reste dans la palette et le menu du compte). */
  menu?: false;
  /** Droit nécessaire pour voir l'écran (menu, palette). */
  right?: Right;
}

/** Nombre de choses à traiter, par compteur du menu. */
export type TodoCounts = Record<NonNullable<NavItem['count']>, number>;

export interface NavSection {
  title: string;
  items: NavItem[];
}

export const NAV: NavSection[] = [
  { title: 'Pilotage', items: [{ path: '/', label: 'Tableau de bord', icon: 'dashboard', keywords: 'accueil chiffres' }] },
  {
    title: 'Modération',
    items: [
      { path: '/verifications', label: 'Vérifications', icon: 'shield', count: 'pending', keywords: 'dossiers pièces kyc' },
      { path: '/reports', label: 'Signalements', icon: 'flag', count: 'reports', keywords: 'avis modération' },
      { path: '/support', label: 'Demandes d’aide', icon: 'help', count: 'support', keywords: 'support tickets assistance contact' },
    ],
  },
  {
    title: 'Comptes',
    items: [
      { path: '/providers', label: 'Prestataires', icon: 'tools', keywords: 'artisans entreprises' },
      { path: '/clients', label: 'Clients', icon: 'users', keywords: 'comptes' },
    ],
  },
  {
    title: 'Activité',
    items: [
      { path: '/requests', label: 'Demandes et missions', icon: 'file', keywords: 'propositions' },
      { path: '/mission-outcomes', label: 'Suivi des missions', icon: 'trend', keywords: 'annulations artisans contournement relance taux' },
      { path: '/trades', label: 'Métiers', icon: 'layers', keywords: 'catalogue proposés valider' },
      { path: '/payments', label: 'Paiements', icon: 'wallet', count: 'payments', keywords: 'mobile money orange moov abonnement reçu valider' },
      { path: '/cities', label: 'Pays et villes', icon: 'pin', keywords: 'zones géographie localisation ouvrir ville' },
      { path: '/plans', label: 'Plans', icon: 'wallet', keywords: 'abonnement pro prix limite quota propositions zones monétisation' },
    ],
  },
  {
    title: 'Administration',
    items: [
      { path: '/team', label: 'Équipe', icon: 'team', keywords: 'membres staff rôles' },
      { path: '/journal', label: 'Journal', icon: 'history', keywords: 'audit historique traces actions', right: 'admin' },
      { path: '/notifications', label: 'Notifications', icon: 'bell', keywords: 'push annonce message envoyer', right: 'admin' },
      { path: '/app-config', label: 'Configuration de l’app', icon: 'phone', keywords: 'version mise à jour maintenance boutique store mobile' },
      { path: '/legal', label: 'Textes légaux', icon: 'file', keywords: 'cgu conditions utilisation confidentialité rgpd politique' },
      { path: '/account', label: 'Mon compte', icon: 'user', keywords: 'mot de passe thème profil sécurité', menu: false },
    ],
  },
];

/** Texte comparable : minuscules, sans accents. */
export function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}
