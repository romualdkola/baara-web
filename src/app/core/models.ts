// Réponses de l'API v2 (/api/v2/admin et /api/v2/auth/staff), telles que les renvoie TrustLinkApi.

export type StaffRole = 'SUPER_ADMIN' | 'MODERATOR' | 'SUPPORT';
export type AccountStatus = 'ACTIVE' | 'SUSPENDED';
/** Statut d'un compte de l'app : DELETED après la suppression demandée par son titulaire. */
export type AppAccountStatus = AccountStatus | 'DELETED';
export type VerificationStatus = 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED';

export interface StaffView {
  id: number;
  email: string;
  fullName: string;
  role: StaffRole;
  status: AccountStatus;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface StaffChallenge {
  challengeToken: string;
  enrollment: { secret: string; otpauthUri: string } | null;
}

export interface StaffSession {
  tokens: TokenPair;
  staff: StaffView;
}

export interface TradeRef {
  id: number;
  label: string;
}

export interface AuditEntry {
  id: number;
  action: string;
  targetType: string;
  targetId: number;
  note: string | null;
  staffName: string | null;
  createdAt: string;
}

/** Ligne du journal de toute l'équipe, avec le nom actuel de la cible. */
export interface JournalEntry {
  id: number;
  action: string;
  targetType: string;
  targetId: number | null;
  targetLabel: string | null;
  note: string | null;
  staffId: number | null;
  staffName: string | null;
  createdAt: string;
}

export interface DayPoint {
  day: string;
  requestsPublished: number;
  missionsCompleted: number;
  volumePaidFcfa: number;
  newAccounts: number;
}

export interface MessageLine {
  id: number;
  side: 'CLIENT' | 'PROVIDER';
  senderName: string | null;
  body: string | null;
  documentId: number | null;
  createdAt: string;
  readAt: string | null;
}

export interface MessageThread {
  businessId: number;
  businessName: string;
  messages: MessageLine[];
}

export type Audience = 'ALL' | 'CLIENTS' | 'PROVIDERS';
export interface AudienceCounts {
  all: number;
  clients: number;
  providers: number;
  /** Comptes qui ont un appareil enregistré : les seuls à recevoir le push. */
  reachable: { all: number; clients: number; providers: number };
}

/** Actualité, ou offre promotionnelle : l'app les présente différemment. */
export type BroadcastCategory = 'NEWS' | 'PROMO';

/** Annonce envoyée ; reads : comptes qui l'ont ouverte dans l'app, inconnu au-delà de 90 jours. */
export interface BroadcastRow {
  id: number;
  audience: Audience;
  category: BroadcastCategory;
  title: string;
  body: string;
  recipients: number;
  reads: number | null;
  staffName: string | null;
  createdAt: string;
}

// --- Pays et villes ----------------------------------------------------------------------

export interface AdminCity {
  id: number;
  name: string;
  active: boolean;
  requestCount: number;
}

export interface AdminCountry {
  id: number;
  code: string;
  name: string;
  /** Indicatif (« +226 ») ; null si la numérotation du pays n'est pas connue de l'API. */
  dialCode: string | null;
  /** Villes proposées pour publier une demande. */
  active: boolean;
  /** Création de compte possible avec un numéro de ce pays. */
  signupOpen: boolean;
  cities: AdminCity[];
}

/** Photo de la galerie publique ; visible : faux si l'artisan a retiré le métier de la photo. */
export interface GalleryPhoto {
  id: number;
  documentId: number;
  caption: string | null;
  trade: string;
  visible: boolean;
  createdAt: string;
}

// --- Vérifications -----------------------------------------------------------------------

export interface QueueItem {
  id: number;
  status: VerificationStatus;
  accountId: number;
  fullName: string | null;
  phone: string;
  businessId: number;
  businessName: string;
  trades: string | null;
  radiusKm: number;
  documentCount: number;
  submittedAt: string | null;
  reviewedAt: string | null;
  reason: string | null;
}

export interface ReviewDetail {
  id: number;
  status: VerificationStatus;
  reason: string | null;
  submittedAt: string | null;
  reviewedAt: string | null;
  reviewedBy: string | null;
  accountId: number;
  fullName: string | null;
  phone: string;
  accountStatus: AccountStatus;
  accountCreatedAt: string;
  businessId: number;
  businessName: string;
  description: string | null;
  yearsExperience: number | null;
  radiusKm: number;
  trades: TradeRef[];
  /** erasedAt : fichier effacé après son délai de conservation ; absent des anciennes versions de l’API. */
  documents: { id: number; type: string; erasedAt?: string | null }[];
  previous: { id: number; status: VerificationStatus; reason: string | null; submittedAt: string | null; reviewedAt: string | null }[];
  history: AuditEntry[];
}

// --- Prestataires et clients ---------------------------------------------------------------

export type ProviderStatusFilter = 'VERIFIED' | 'PENDING' | 'SUSPENDED';

export interface ProviderRow {
  businessId: number;
  accountId: number;
  fullName: string | null;
  phone: string;
  businessName: string;
  trades: string | null;
  ratingAvg: number | null;
  ratingCount: number;
  completedMissions: number;
  status: string;
  createdAt: string;
  lastActivityAt: string | null;
}

export interface MemberView {
  accountId: number;
  fullName: string | null;
  phone: string;
  role: 'MANAGER' | 'ARTISAN';
  accountStatus: AppAccountStatus;
  verificationStatus: VerificationStatus;
  /** Suppression demandée depuis l'app : date à laquelle elle aura lieu, sauf rétractation. */
  deletionScheduledAt: string | null;
}

/** Issue des missions d'un artisan sur une période (suivi des missions). */
export interface MissionOutcomeRow {
  businessId: number;
  businessName: string;
  /** Missions pour lesquelles un client l'a retenu. */
  assigned: number;
  completed: number;
  running: number;
  cancelledByProvider: number;
  cancelledByClient: number;
  cancelledByTeam: number;
  /** Annulations dont l'API n'a pas noté l'auteur. */
  cancelledUnknown: number;
  /** Clients qui disent que le travail a été fait malgré l'annulation, ou sans aucune étape déclarée. */
  workDoneAnyway: number;
  followUpNo: number;
  followUpPending: number;
  /** Missions closes d'office, restées sans suite ; absent d'une API plus ancienne. */
  expired?: number;
}

export interface ProviderDetail {
  businessId: number;
  businessName: string;
  description: string | null;
  yearsExperience: number | null;
  radiusKm: number;
  available: boolean;
  trades: TradeRef[];
  createdAt: string;
  status: string;
  manager: MemberView | null;
  members: MemberView[];
  stats: {
    ratingAvg: number | null;
    ratingCount: number;
    completedMissions: number;
    cancelledMissions: number;
    volumePaidFcfa: number;
    pendingProposals: number;
  };
  missions: {
    missionId: number;
    requestId: number;
    ref: string;
    title: string;
    clientName: string | null;
    district: string;
    scheduledAt: string | null;
    priceFcfa: number | null;
    status: string;
  }[];
  reviews: {
    id: number;
    rating: number;
    comment: string | null;
    tags: string | null;
    clientName: string | null;
    createdAt: string;
    hidden: boolean;
    hiddenReason: string | null;
    reply: string | null;
  }[];
  history: AuditEntry[];
}

export interface ClientRow {
  id: number;
  fullName: string | null;
  phone: string;
  status: AppAccountStatus;
  provider: boolean;
  requestCount: number;
  lastRequestAt: string | null;
  createdAt: string;
  deletionScheduledAt: string | null;
}

/**
 * Suppression demandée par le titulaire depuis l'app : programmée (rétractable jusqu'à scheduledAt)
 * ou effectuée (deletedAt, données anonymisées).
 */
export interface AccountDeletion {
  requestedAt: string | null;
  scheduledAt: string | null;
  reason: string | null;
  deletedAt: string | null;
}

export interface ClientDetail {
  id: number;
  fullName: string | null;
  phone: string;
  status: AppAccountStatus;
  provider: boolean;
  businessId: number | null;
  createdAt: string;
  stats: { requests: number; open: number; done: number; cancelled: number; volumePaidFcfa: number; reviewsGiven: number };
  requests: RequestRow[];
  history: AuditEntry[];
  /** Absent si aucune suppression n'est demandée (ou si elle a été annulée). */
  deletion: AccountDeletion | null;
}

export interface AccountState {
  id: number;
  fullName: string | null;
  status: AccountStatus;
}

// --- Activité -------------------------------------------------------------------------------

export type Stage = 'OPEN' | 'IN_PROGRESS' | 'DONE' | 'CANCELLED' | 'DISPUTED';
export type Period = 'TODAY' | 'WEEK' | 'MONTH';

export interface RequestRow {
  id: number;
  ref: string;
  title: string;
  trade: string;
  district: string;
  status: string;
  urgent: boolean;
  amountFcfa: number | null;
  proposalCount: number;
  clientId: number;
  clientName: string | null;
  businessId: number | null;
  businessName: string | null;
  createdAt: string;
}

export interface Dashboard {
  period: Period;
  since: string;
  kpis: {
    requestsPublished: number;
    requestsWithoutOffer: number;
    missionsCompleted: number;
    averageRating: number | null;
    volumePaidFcfa: number;
    newAccounts: number;
    newProviders: number;
  };
  todo: {
    pendingVerifications: number;
    oldestPendingSince: string | null;
    staleRequests: number;
    openReports: number;
    oldestOpenReportSince: string | null;
    /** Demandes d'aide en attente de l'équipe (absent avant l'API des demandes d'aide). */
    waitingTickets?: number;
    oldestWaitingTicketSince?: string | null;
    /** Paiements de plans déclarés par les artisans, à vérifier (absent avant l'API des paiements). */
    declaredPayments?: number;
  };
  recentRequests: RequestRow[];
}

export interface BusinessCard {
  id: number;
  displayName: string;
  ratingAvg: number | null;
  ratingCount: number;
  completedMissions: number;
  verified: boolean;
}

export interface ProposalView {
  id: number;
  business: BusinessCard;
  priceFcfa: number;
  partsIncluded: boolean;
  proposedAt: string | null;
  message: string | null;
  status: string;
  createdAt: string;
}

export interface MissionView {
  id: number;
  status: string;
  priceFcfa: number | null;
  business: BusinessCard;
  artisanName: string | null;
  scheduledAt: string | null;
  enRouteAt: string | null;
  onSiteAt: string | null;
  startedAt: string | null;
  doneAt: string | null;
  confirmedAt: string | null;
  paymentMethod: string | null;
  paidAt: string | null;
  reviewed: boolean;
}

export interface AdminRequestDetail {
  ref: string;
  client: { id: number; fullName: string | null; phone: string; status: AccountStatus };
  history: AuditEntry[];
  request: {
    id: number;
    title: string;
    description: string | null;
    trade: TradeRef;
    district: string;
    address: string | null;
    preferredDate: string | null;
    timeSlot: string;
    budgetFcfa: number | null;
    urgent: boolean;
    mode: string;
    status: string;
    cancellationReason: string | null;
    createdAt: string;
    proposals: ProposalView[];
    mission: MissionView | null;
  };
}

// --- Modération ------------------------------------------------------------------------------

export type ReportStatus = 'OPEN' | 'RESOLVED' | 'DISMISSED';
export type ReportTargetType = 'REQUEST' | 'MISSION' | 'BUSINESS' | 'REVIEW' | 'MESSAGE';
export type ReportReason =
  | 'FRAUD'
  | 'INAPPROPRIATE'
  | 'HARASSMENT'
  | 'NO_SHOW'
  | 'POOR_WORK'
  | 'PAYMENT'
  | 'FAKE_REVIEW'
  | 'OTHER';

export interface ReportRow {
  id: number;
  targetType: ReportTargetType;
  targetId: number;
  /** Titre de la demande, nom de l'entreprise, début de l'avis ou du message ; null si la cible n'existe plus. */
  targetLabel: string | null;
  reason: ReportReason;
  details: string | null;
  status: ReportStatus;
  reporterId: number;
  reporterName: string | null;
  /** Signalements encore ouverts sur la même cible (celui-ci compris s'il l'est). */
  openOnTarget: number;
  createdAt: string;
  resolvedAt: string | null;
}

/** Ce qui est signalé, avec de quoi ouvrir la demande ou la fiche de l'entreprise. */
export interface ReportTarget {
  requestId: number | null;
  businessId: number | null;
  businessName: string | null;
  text: string | null;
  rating: number | null;
  hidden: boolean;
  authorName: string | null;
  /** Compte de l'auteur : client de la demande ou de la mission, auteur de l'avis, expéditeur, gérant de l'entreprise. */
  authorId: number | null;
}

export interface ReportDetail {
  report: ReportRow;
  resolutionNote: string | null;
  target: ReportTarget | null;
  sameTarget: ReportRow[];
  history: AuditEntry[];
}

export interface ReviewState {
  id: number;
  businessId: number;
  hidden: boolean;
  hiddenReason: string | null;
}

// --- Configuration ---------------------------------------------------------------------------

export interface TradeRow {
  id: number;
  family: string;
  label: string;
  active: boolean;
  sortOrder: number;
  providerCount: number;
  requestCount: number;
  /** Proposé par un artisan, utilisable tout de suite, en attente de validation par l'équipe. */
  pending?: boolean;
  proposedBy?: string | null;
}

// --- Plans des artisans ----------------------------------------------------------------------

export type PlanCode = 'FREE' | 'PRO' | 'PRO_PLUS' | string;

export interface PlanRow {
  code: PlanCode;
  label: string;
  priceFcfa: number;
  /** null : propositions illimitées. */
  monthlyProposals: number | null;
  featured: boolean;
  activeBusinesses: number;
}

export interface PlanChanges {
  label?: string;
  priceFcfa?: number;
  monthlyProposals?: number;
  unlimited?: boolean;
}

/** Zone où la limite du plan gratuit s'applique ; ville ou métier vide : tous. */
export interface QuotaRule {
  id: number;
  cityId: number | null;
  city: string | null;
  tradeId: number | null;
  trade: string | null;
  createdAt: string;
}

export interface CountryCities {
  code: string;
  name: string;
  cities: { id: number; name: string }[];
}

export interface PlanView {
  code: PlanCode;
  label: string;
  priceFcfa: number;
  monthlyProposals: number | null;
  featured: boolean;
}

export interface BusinessPlan {
  current: {
    plan: PlanView;
    endsAt: string | null;
    quota: { enforced: boolean; used: number; limit: number | null; resetsAt: string };
    plans: PlanView[];
  };
  history: {
    id: number;
    planCode: PlanCode;
    startsAt: string;
    endsAt: string;
    source: 'ADMIN' | 'PAYMENT';
    note: string | null;
    createdAt: string;
  }[];
}

export interface TemporaryPassword {
  accountId: number;
  temporaryPassword: string;
}

export interface Invited {
  staff: StaffView;
  temporaryPassword: string;
}

/** Configuration à distance de l'app mobile (une seule, réglée par le super admin). */
export interface AppConfig {
  minVersion: string;
  latestVersion: string | null;
  maintenance: boolean;
  maintenanceMessage: string | null;
  androidStoreUrl: string | null;
  iosStoreUrl: string | null;
}

export interface AdminAppConfig {
  config: AppConfig;
  updatedBy: number | null;
  updatedAt: string;
}

/** Modification partielle : un champ absent ne change pas, une chaîne vide efface un champ facultatif. */
export type AppConfigChanges = Partial<{
  minVersion: string;
  latestVersion: string;
  maintenance: boolean;
  maintenanceMessage: string;
  androidStoreUrl: string;
  iosStoreUrl: string;
}>;

export type LegalKind = 'TERMS' | 'PRIVACY';

/** Une version d'un texte légal. */
export interface LegalDocument {
  id: number;
  kind: LegalKind;
  version: number;
  title: string;
  summary: string | null;
  content: string;
  publishedAt: string;
}

/** Version vue par l'équipe : en vigueur ou non, et combien de comptes l'ont acceptée. */
export interface AdminLegalDocument {
  document: LegalDocument;
  current: boolean;
  acceptances: number;
  publishedBy: number | null;
}

export interface LegalDraft {
  kind: LegalKind;
  title: string;
  summary: string;
  content: string;
}

// Demandes d'aide écrites depuis l'app
export type SupportStatus = 'OPEN' | 'ANSWERED' | 'CLOSED';
export type SupportCategory = 'ACCOUNT' | 'REQUEST' | 'MISSION' | 'PAYMENT' | 'BUG' | 'OTHER';

export interface SupportTicket {
  id: number;
  category: SupportCategory;
  subject: string;
  status: SupportStatus;
  createdAt: string;
  updatedAt: string;
  lastMessage: string | null;
  /** Le dernier message vient de l'équipe. */
  lastFromTeam: boolean;
}

export interface SupportRow {
  ticket: SupportTicket;
  accountId: number;
  accountName: string | null;
  accountPhone: string;
  messageCount: number;
}

export interface SupportMessage {
  id: number;
  fromTeam: boolean;
  staffName: string | null;
  body: string;
  documentId: number | null;
  createdAt: string;
}

export interface SupportDetail {
  row: SupportRow;
  messages: SupportMessage[];
  closedAt: string | null;
  closedBy: string | null;
}
