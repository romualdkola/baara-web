import { Pipe, PipeTransform } from '@angular/core';

import { JournalEntry } from '../core/models';

/** Libellé et classe de pastille (voir .pill dans styles.scss) d'un statut renvoyé par l'API. */
export interface Badge {
  label: string;
  tone: string;
}

const REQUEST: Record<string, Badge> = {
  DRAFT: { label: 'Brouillon', tone: '' },
  PUBLISHED: { label: 'Publiée', tone: 'terra-soft' },
  OFFERS_RECEIVED: { label: 'Propositions reçues', tone: 'yellow' },
  ASSIGNED: { label: 'Artisan retenu', tone: 'green-soft' },
  IN_PROGRESS: { label: 'En cours', tone: 'green-soft' },
  COMPLETED: { label: 'Terminée', tone: '' },
  PAID: { label: 'Payée', tone: 'green' },
  REVIEWED: { label: 'Notée', tone: 'green' },
  CANCELLED: { label: 'Annulée', tone: '' },
  DISPUTED: { label: 'Litige', tone: 'terra' },
};

const PROVIDER: Record<string, Badge> = {
  APPROVED: { label: 'Vérifié', tone: 'green' },
  PENDING: { label: 'En attente', tone: 'yellow-soft' },
  DRAFT: { label: 'Dossier à envoyer', tone: '' },
  REJECTED: { label: 'Refusé', tone: 'terra-soft' },
  SUSPENDED: { label: 'Suspendu', tone: 'terra-soft' },
};

const ACCOUNT: Record<string, Badge> = {
  ACTIVE: { label: 'Actif', tone: 'green-soft' },
  SUSPENDED: { label: 'Suspendu', tone: 'terra-soft' },
  DELETED: { label: 'Supprimé', tone: 'ink' },
};

const REPORT: Record<string, Badge> = {
  OPEN: { label: 'Ouvert', tone: 'terra-soft' },
  RESOLVED: { label: 'Résolu', tone: 'green' },
  DISMISSED: { label: 'Classé sans suite', tone: '' },
};

const SUPPORT: Record<string, Badge> = {
  OPEN: { label: 'À répondre', tone: 'terra-soft' },
  ANSWERED: { label: 'Répondu', tone: 'green-soft' },
  CLOSED: { label: 'Close', tone: '' },
};

/** Sujets des demandes d'aide, comme dans l'app. */
export const SUPPORT_CATEGORIES: Record<string, string> = {
  ACCOUNT: 'Compte',
  REQUEST: 'Demande',
  MISSION: 'Mission',
  PAYMENT: 'Paiement',
  BUG: 'Problème dans l’app',
  OTHER: 'Autre',
};

const MISSION: Record<string, Badge> = {
  SCHEDULED: { label: 'Prévue', tone: 'green-soft' },
  EN_ROUTE: { label: 'En route', tone: 'yellow' },
  ON_SITE: { label: 'Sur place', tone: 'yellow' },
  IN_PROGRESS: { label: 'Travaux en cours', tone: 'yellow' },
  DONE_BY_PROVIDER: { label: 'Attente du client', tone: 'yellow-soft' },
  CONFIRMED: { label: 'Terminée', tone: 'green' },
  CANCELLED: { label: 'Annulée', tone: '' },
};

const PROPOSAL: Record<string, Badge> = {
  AWAITING_MANAGER: { label: 'À valider par le gérant', tone: 'yellow-soft' },
  SENT: { label: 'Envoyée', tone: 'yellow-soft' },
  ACCEPTED: { label: 'Retenue', tone: 'green' },
  DECLINED: { label: 'Non retenue', tone: '' },
  WITHDRAWN: { label: 'Retirée', tone: '' },
  EXPIRED: { label: 'Expirée', tone: '' },
};

export const ROLES: Record<string, string> = {
  SUPER_ADMIN: 'Super admin',
  MODERATOR: 'Modérateur',
  SUPPORT: 'Support',
};

export const ROLE_RIGHTS: Record<string, string> = {
  SUPER_ADMIN: 'Tout, y compris métiers et équipe',
  MODERATOR: 'Vérifications et suspensions',
  SUPPORT: 'Consultation et notes internes',
};

export const DOCUMENTS: Record<string, string> = {
  ID_FRONT: 'Pièce d’identité, recto',
  ID_BACK: 'Pièce d’identité, verso',
  SELFIE: 'Selfie avec la pièce',
  PORTFOLIO: 'Réalisation',
};

/** Ce qui peut être signalé depuis l'app. */
export const REPORT_TARGETS: Record<string, string> = {
  REQUEST: 'Demande',
  MISSION: 'Mission',
  BUSINESS: 'Entreprise',
  REVIEW: 'Avis',
  MESSAGE: 'Message',
};

/** Motifs de signalement choisis dans l'app. */
export const REPORT_REASONS: Record<string, string> = {
  FRAUD: 'Fraude ou arnaque',
  INAPPROPRIATE: 'Contenu inapproprié',
  HARASSMENT: 'Harcèlement',
  NO_SHOW: 'Absent au rendez-vous',
  POOR_WORK: 'Travail mal fait',
  PAYMENT: 'Problème de paiement',
  FAKE_REVIEW: 'Faux avis',
  OTHER: 'Autre',
};

// Actions du journal d'audit, en clair
const ACTIONS: Record<string, string> = {
  VERIFICATION_APPROVED: 'Profil validé',
  VERIFICATION_REJECTED: 'Dossier refusé',
  ACCOUNT_SUSPENDED: 'Compte suspendu',
  ACCOUNT_REACTIVATED: 'Compte réactivé',
  NOTE: 'Note interne',
  TRADE_CREATED: 'Métier ajouté',
  TRADE_UPDATED: 'Métier modifié',
  STAFF_INVITED: 'Membre invité',
  STAFF_ROLE_CHANGED: 'Rôle changé',
  STAFF_SUSPENDED: 'Membre suspendu',
  STAFF_REACTIVATED: 'Membre réactivé',
  STAFF_ACCESS_RESET: 'Accès réinitialisés',
  STAFF_LOCKED: 'Compte verrouillé',
  STAFF_LOGIN: 'Connexion',
  STAFF_PASSWORD_CHANGED: 'Mot de passe changé',
  ACCOUNT_PASSWORD_RESET: 'Mot de passe réinitialisé',
  ACCOUNT_DELETION_REQUESTED: 'Suppression demandée par le titulaire',
  ACCOUNT_DELETION_CANCELLED: 'Suppression annulée par le titulaire',
  ACCOUNT_DELETED: 'Compte supprimé et anonymisé',
  REPORT_RESOLVED: 'Signalement résolu',
  REPORT_DISMISSED: 'Signalement classé sans suite',
  REVIEW_HIDDEN: 'Avis masqué',
  REVIEW_RESTORED: 'Avis rétabli',
  ACCOUNT_SIGNED_OUT: 'Déconnecté de tous les appareils',
  MESSAGES_VIEWED: 'Messages consultés',
  IDENTITY_DOCUMENT_VIEWED: 'Pièce d’identité ouverte',
  BROADCAST_SENT: 'Notification envoyée',
  TRADE_APPROVED: 'Métier validé',
  TRADE_MERGED: 'Métiers fusionnés',
  PLAN_UPDATED: 'Plan modifié',
  QUOTA_RULE_ADDED: 'Zone limitée ajoutée',
  QUOTA_RULE_REMOVED: 'Zone limitée retirée',
  SUBSCRIPTION_GRANTED: 'Plan accordé',
  SUBSCRIPTION_ENDED: 'Abonnement arrêté',
  PAYMENT_CONFIRMED: 'Paiement validé',
  PAYMENT_REJECTED: 'Paiement refusé',
  PAYMENT_OPERATOR_UPDATED: 'Compte Mobile Money modifié',
  APP_CONFIG_UPDATED: 'Configuration de l’app modifiée',
  LEGAL_PUBLISHED: 'Texte légal publié',
  SUPPORT_ANSWERED: 'Réponse à une demande d’aide',
  SUPPORT_ANSWERED_CLOSED: 'Réponse et clôture d’une demande d’aide',
  SUPPORT_CLOSED: 'Demande d’aide close',
  REQUEST_CANCELLED: 'Demande annulée par l’équipe',
  GALLERY_PHOTO_REMOVED: 'Photo de galerie retirée',
  CITY_CREATED: 'Ville ajoutée',
  CITY_UPDATED: 'Ville modifiée',
  COUNTRY_UPDATED: 'Pays modifié',
};

/** Cibles du journal d'audit, en clair. */
export const TARGET_TYPES: Record<string, string> = {
  ACCOUNT: 'Comptes',
  VERIFICATION: 'Vérifications',
  REVIEW: 'Avis',
  REQUEST: 'Demandes',
  TRADE: 'Métiers',
  DOCUMENT: 'Pièces d’identité',
  STAFF: 'Équipe',
  BROADCAST: 'Notifications',
  APP_CONFIG: 'Configuration de l’app',
  LEGAL: 'Texte légal',
  SUPPORT_TICKET: 'Demandes d’aide',
  BUSINESS: 'Entreprises',
  CITY: 'Villes',
  COUNTRY: 'Pays',
  REPORT: 'Signalements',
  PLAN: 'Plans',
  QUOTA_RULE: 'Zones limitées',
  PAYMENT_OPERATOR: 'Comptes Mobile Money',
};

/** Nom d'une cible que l'API renvoie sans libellé. */
const TARGET_NAMES: Record<string, string> = {
  BUSINESS: 'Entreprise',
  REPORT: 'Signalement',
  PLAN: 'Plan',
  QUOTA_RULE: 'Zone limitée',
  PAYMENT_OPERATOR: 'Compte Mobile Money',
};

/** Cible d'une ligne du journal, en clair. Certaines actions (plan modifié, zone ajoutée) n'ont pas de numéro. */
export function auditTargetName(e: Pick<JournalEntry, 'targetType' | 'targetId' | 'targetLabel'>): string {
  if (e.targetType === 'BROADCAST') return 'Annonce';
  if (e.targetType === 'APP_CONFIG') return 'Configuration de l’app';
  if (e.targetLabel) return e.targetLabel;
  const name = TARGET_NAMES[e.targetType] ?? TARGET_TYPES[e.targetType] ?? e.targetType;
  return e.targetId === null ? name : `${name} n° ${e.targetId}`;
}

const TABLES = { request: REQUEST, provider: PROVIDER, account: ACCOUNT, mission: MISSION, proposal: PROPOSAL, report: REPORT, support: SUPPORT };
export type BadgeKind = keyof typeof TABLES;

export function badge(kind: BadgeKind, status: string | null | undefined): Badge {
  return (status && TABLES[kind][status]) || { label: status ?? '—', tone: '' };
}

@Pipe({ name: 'badge' })
export class BadgePipe implements PipeTransform {
  transform(status: string | null | undefined, kind: BadgeKind): Badge {
    return badge(kind, status);
  }
}

/** Action du journal en clair (pour les exports). */
export function actionLabel(action: string): string {
  return ACTIONS[action] ?? action;
}

@Pipe({ name: 'action' })
export class ActionPipe implements PipeTransform {
  transform(action: string): string {
    return ACTIONS[action] ?? action;
  }
}
