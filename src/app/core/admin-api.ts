import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom, Subject } from 'rxjs';

import { environment } from '../../environments/environment';
import {
  AdminAppConfig,
  AdminCountry,
  BroadcastCategory,
  BroadcastRow,
  GalleryPhoto,
  AppConfigChanges,
  AccountState,
  AccountStatus,
  AdminRequestDetail,
  Audience,
  AudienceCounts,
  AuditEntry,
  ClientDetail,
  ClientRow,
  Dashboard,
  DayPoint,
  Invited,
  JournalEntry,
  MessageThread,
  Period,
  MissionOutcomeRow,
  ProviderDetail,
  ProviderRow,
  ProviderStatusFilter,
  QueueItem,
  ReportDetail,
  ReportRow,
  ReportStatus,
  ReportTargetType,
  RequestRow,
  ReviewDetail,
  ReviewState,
  Stage,
  StaffRole,
  StaffView,
  TemporaryPassword,
  TradeRow,
  PlanRow,
  PlanChanges,
  QuotaRule,
  CountryCities,
  BusinessPlan,
  VerificationStatus, AdminLegalDocument, LegalDraft, SupportDetail, SupportRow, SupportStatus } from './models';
import { PaymentOperator, PaymentOperatorChanges, PaymentRow, PaymentStatus } from './payment-models';

/** Paramètres de requête sans les valeurs vides. */
function params(values: Record<string, string | number | null | undefined>): HttpParams {
  let p = new HttpParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== null && value !== undefined && value !== '') p = p.set(key, String(value));
  }
  return p;
}

/** Routes du back-office (/api/v2/admin), une méthode par écran ou par action. */
@Injectable({ providedIn: 'root' })
export class AdminApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/api/v2/admin`;
  private readonly changedSubject = new Subject<void>();

  /** Émet après chaque action réussie (POST, PATCH) : le cadre recompte alors les tâches du menu. */
  readonly changed = this.changedSubject.asObservable();

  private get<T>(path: string, query: Record<string, string | number | null | undefined> = {}): Promise<T> {
    return firstValueFrom(this.http.get<T>(this.base + path, { params: params(query) }));
  }

  private post<T>(path: string, body: unknown = {}): Promise<T> {
    return this.changing(firstValueFrom(this.http.post<T>(this.base + path, body)));
  }

  private patch<T>(path: string, body: unknown): Promise<T> {
    return this.changing(firstValueFrom(this.http.patch<T>(this.base + path, body)));
  }

  private delete<T>(path: string): Promise<T> {
    return this.changing(firstValueFrom(this.http.delete<T>(this.base + path)));
  }

  private async changing<T>(action: Promise<T>): Promise<T> {
    const result = await action;
    this.changedSubject.next();
    return result;
  }

  // Tableau de bord et activité
  dashboard(period: Period) {
    return this.get<Dashboard>('/dashboard', { period });
  }
  requests(filter: { stage?: Stage | null; q?: string; clientId?: number; businessId?: number }) {
    return this.get<RequestRow[]>('/requests', filter);
  }
  request(id: number) {
    return this.get<AdminRequestDetail>(`/requests/${id}`);
  }
  /** Courbes du tableau de bord : un point par jour, aujourd'hui compris. */
  series(days: number) {
    return this.get<DayPoint[]>('/dashboard/series', { days });
  }
  /** Messages de la demande, fil par entreprise. La consultation est inscrite au journal. */
  requestMessages(id: number) {
    return this.get<MessageThread[]>(`/requests/${id}/messages`);
  }

  /** Annule une demande non terminée : le client reçoit le motif, l'artisan retenu est prévenu. */
  cancelRequest(id: number, reason: string) {
    return this.post<AdminRequestDetail>(`/requests/${id}/cancel`, { reason });
  }

  // Vérifications
  verifications(status: VerificationStatus, q: string) {
    return this.get<QueueItem[]>('/verifications', { status, q });
  }
  verification(id: number) {
    return this.get<ReviewDetail>(`/verifications/${id}`);
  }
  approve(id: number) {
    return this.post<ReviewDetail>(`/verifications/${id}/approve`);
  }
  reject(id: number, reason: string) {
    return this.post<ReviewDetail>(`/verifications/${id}/reject`, { reason });
  }

  /** Adresse de lecture d'une pièce (URL signée, valable quelques minutes). */
  async documentUrl(documentId: number): Promise<string> {
    const link = await firstValueFrom(
      this.http.get<{ url: string }>(`${environment.apiUrl}/api/v2/files/${documentId}`),
    );
    return environment.apiUrl + link.url;
  }

  // Prestataires, clients, comptes
  providers(filter: { status?: ProviderStatusFilter | null; tradeId?: number | null; q?: string }) {
    return this.get<ProviderRow[]>('/providers', filter);
  }
  provider(businessId: number) {
    return this.get<ProviderDetail>(`/providers/${businessId}`);
  }
  /** Issue des missions par artisan sur les `days` derniers jours ; 0 : depuis le début. */
  missionOutcomes(days: number) {
    return this.get<MissionOutcomeRow[]>('/mission-outcomes', { days });
  }
  gallery(businessId: number) {
    return this.get<GalleryPhoto[]>(`/providers/${businessId}/gallery`);
  }
  /** Retire une photo de la galerie publique ; les gérants reçoivent le motif. */
  removeGalleryPhoto(businessId: number, photoId: number, reason: string) {
    return this.post<GalleryPhoto[]>(`/providers/${businessId}/gallery/${photoId}/remove`, { reason });
  }
  clients(filter: { status?: AccountStatus | null; q?: string }) {
    return this.get<ClientRow[]>('/clients', filter);
  }
  client(accountId: number) {
    return this.get<ClientDetail>(`/clients/${accountId}`);
  }
  suspend(accountId: number, reason: string) {
    return this.post<AccountState>(`/accounts/${accountId}/suspend`, { reason });
  }
  reactivate(accountId: number, note: string) {
    return this.post<AccountState>(`/accounts/${accountId}/reactivate`, { note: note || null });
  }
  resetPassword(accountId: number) {
    return this.post<TemporaryPassword>(`/accounts/${accountId}/reset-password`, {});
  }
  /** Ferme toutes les sessions du compte : reconnexion demandée sur chaque appareil. */
  signOut(accountId: number) {
    return this.post<{ accountId: number; sessionsClosed: number }>(`/accounts/${accountId}/sign-out`);
  }
  addNote(accountId: number, note: string) {
    return this.post<AuditEntry>(`/accounts/${accountId}/notes`, { note });
  }

  // Demandes d'aide
  supportTickets(status: SupportStatus) {
    return this.get<SupportRow[]>('/support/tickets', { status });
  }
  supportTicket(id: number) {
    return this.get<SupportDetail>(`/support/tickets/${id}`);
  }
  /** Répond au compte, qui reçoit une notification ; close : clôt la demande en même temps. */
  answerSupport(id: number, message: string, close: boolean) {
    return this.post<SupportDetail>(`/support/tickets/${id}/answer`, { message, close });
  }
  /** Clôt la demande sans y répondre (doublon, problème réglé ailleurs) ; le compte n'est pas prévenu. */
  closeSupport(id: number, note: string) {
    return this.post<SupportDetail>(`/support/tickets/${id}/close`, { note: note || null });
  }

  // Modération : signalements et avis
  reports(filter: { status: ReportStatus; targetType?: ReportTargetType | null }) {
    return this.get<ReportRow[]>('/reports', filter);
  }
  report(id: number) {
    return this.get<ReportDetail>(`/reports/${id}`);
  }
  /** Résout le signalement et les autres ouverts sur la même cible ; leurs auteurs sont prévenus. */
  resolveReport(id: number, note: string) {
    return this.post<ReportDetail>(`/reports/${id}/resolve`, { note: note || null });
  }
  /** Classe sans suite le signalement et les autres ouverts sur la même cible. */
  dismissReport(id: number, note: string) {
    return this.post<ReportDetail>(`/reports/${id}/dismiss`, { note: note || null });
  }
  hideReview(reviewId: number, reason: string) {
    return this.post<ReviewState>(`/reviews/${reviewId}/hide`, { reason });
  }
  restoreReview(reviewId: number, note: string) {
    return this.post<ReviewState>(`/reviews/${reviewId}/restore`, { note: note || null });
  }

  // Métiers
  trades() {
    return this.get<TradeRow[]>('/trades');
  }
  createTrade(family: string, label: string) {
    return this.post<TradeRow>('/trades', { family, label });
  }
  updateTrade(id: number, changes: Partial<Pick<TradeRow, 'family' | 'label' | 'active' | 'sortOrder'>>) {
    return this.patch<TradeRow>(`/trades/${id}`, changes);
  }
  /** Fusionne le métier id dans intoId : demandes et prestataires déplacés, doublon supprimé. */
  mergeTrade(id: number, intoId: number) {
    return this.post<TradeRow>(`/trades/${id}/merge`, { intoId });
  }
  /** Valide un métier proposé par un artisan ; l'artisan est prévenu. */
  approveTrade(id: number) {
    return this.post<TradeRow>(`/trades/${id}/approve`);
  }

  // Plans des artisans
  plans() {
    return this.get<PlanRow[]>('/billing/plans');
  }
  updatePlan(code: string, changes: PlanChanges) {
    return this.patch<PlanRow[]>(`/billing/plans/${code}`, changes);
  }
  quotaRules() {
    return this.get<QuotaRule[]>('/billing/quota-rules');
  }
  addQuotaRule(cityId: number | null, tradeId: number | null) {
    return this.post<QuotaRule[]>('/billing/quota-rules', { cityId, tradeId });
  }
  removeQuotaRule(id: number) {
    return this.delete<QuotaRule[]>(`/billing/quota-rules/${id}`);
  }
  businessPlan(businessId: number) {
    return this.get<BusinessPlan>(`/billing/businesses/${businessId}`);
  }
  /** Accorde un plan payant pour 1 à 12 mois (paiement reçu hors de l'app) ; les gérants sont prévenus. */
  grantPlan(businessId: number, planCode: string, months: number, note: string) {
    return this.post<BusinessPlan>(`/billing/businesses/${businessId}/subscriptions`, { planCode, months, note: note || null });
  }
  endSubscription(businessId: number, subscriptionId: number) {
    return this.post<BusinessPlan>(`/billing/businesses/${businessId}/subscriptions/${subscriptionId}/end`);
  }
  // Paiements des plans par Mobile Money
  payments(status: PaymentStatus) {
    return this.get<PaymentRow[]>(`/billing/payments?status=${status}`);
  }
  /** L'argent est arrivé : active le plan. Le numéro du reçu empêche de compter deux fois un même versement. */
  confirmPayment(id: number, operatorReference: string) {
    return this.post<PaymentRow>(`/billing/payments/${id}/confirm`, { operatorReference });
  }
  rejectPayment(id: number, reason: string) {
    return this.post<PaymentRow>(`/billing/payments/${id}/reject`, { reason });
  }
  paymentOperators() {
    return this.get<PaymentOperator[]>('/billing/operators');
  }
  updatePaymentOperator(code: string, changes: PaymentOperatorChanges) {
    return this.patch<PaymentOperator[]>(`/billing/operators/${code}`, changes);
  }
  /** Pays et villes proposés dans l'app (catalogue public). */
  countries() {
    return firstValueFrom(this.http.get<CountryCities[]>(`${environment.apiUrl}/api/v2/geo/countries`));
  }

  // Pays et villes de l'app : chaque action renvoie la liste à jour
  adminCountries() {
    return this.get<AdminCountry[]>('/geo/countries');
  }
  updateCountry(id: number, changes: { active?: boolean; signupOpen?: boolean }) {
    return this.patch<AdminCountry[]>(`/geo/countries/${id}`, changes);
  }
  addCity(countryId: number, name: string) {
    return this.post<AdminCountry[]>(`/geo/countries/${countryId}/cities`, { name });
  }
  updateCity(id: number, changes: { name?: string; active?: boolean }) {
    return this.patch<AdminCountry[]>(`/geo/cities/${id}`, changes);
  }

  // Journal et notifications (super admin)
  journal(filter: {
    targetType?: string | null;
    action?: string | null;
    staffId?: number | null;
    q?: string;
    hideLogins?: string | null;
    before?: number | null;
    limit?: number;
  }) {
    return this.get<JournalEntry[]>('/audit', filter);
  }
  audience() {
    return this.get<AudienceCounts>('/notifications/audience');
  }
  broadcasts() {
    return this.get<BroadcastRow[]>('/notifications');
  }
  broadcast(audience: Audience, category: BroadcastCategory, title: string, body: string) {
    return this.post<{ audience: Audience; recipients: number }>('/notifications', { audience, category, title, body });
  }

  // Configuration de l'app mobile
  appConfig() {
    return this.get<AdminAppConfig>('/config');
  }
  updateAppConfig(changes: AppConfigChanges) {
    return this.patch<AdminAppConfig>('/config', changes);
  }

  legalDocuments() {
    return this.get<AdminLegalDocument[]>('/legal');
  }
  publishLegal(draft: LegalDraft) {
    return this.post<AdminLegalDocument>('/legal', draft);
  }

  // Équipe
  staff() {
    return this.get<StaffView[]>('/staff');
  }
  // totpCode : code de double authentification du moment, exigé par l'API pour ce qui donne des accès
  // (inviter, réinitialiser, changer un rôle, réactiver) ; suspendre n'en demande pas
  invite(email: string, fullName: string, role: StaffRole, totpCode: string) {
    return this.post<Invited>('/staff', { email, fullName, role, totpCode });
  }
  updateStaff(id: number, changes: { role?: StaffRole; status?: AccountStatus; totpCode?: string }) {
    return this.patch<StaffView>(`/staff/${id}`, changes);
  }
  resetAccess(id: number, totpCode: string) {
    return this.post<Invited>(`/staff/${id}/reset-access`, { totpCode });
  }
}
