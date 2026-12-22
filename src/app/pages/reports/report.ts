import { Component, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { AdminApi } from '../../core/admin-api';
import { AuthService, errorMessage } from '../../core/auth';
import { ReportDetail, ReportRow } from '../../core/models';
import { AgoPipe, DayTimePipe } from '../../shared/format';
import { HistoryList } from '../../shared/history-list';
import { BadgePipe, REPORT_REASONS, REPORT_TARGETS } from '../../shared/labels';
import { ReasonDialog } from '../../shared/reason-dialog';
import { Icon } from '../../shared/icon';

type Mode = 'resolve' | 'dismiss' | 'hide' | 'restore';

/**
 * Examen d'un signalement : ce qui est signalé, par qui et pourquoi, les autres signalements sur la même cible,
 * puis la décision (résolu ou classé sans suite, avec une note) et, pour un avis, son masquage.
 */
@Component({
  selector: 'app-report',
  imports: [RouterLink, AgoPipe, DayTimePipe, BadgePipe, HistoryList, ReasonDialog, Icon],
  styleUrl: '../verifications/review.scss',
  template: `
    <div class="page">
      <a class="back" routerLink="/reports"><app-icon name="arrow-left" [size]="15" /> Signalements</a>
      @if (error()) {
        <div class="notice terra" role="alert">{{ error() }}</div>
      }
      @if (detail(); as d) {
        @let r = d.report;
        @let status = r.status | badge: 'report';
        <section class="card">
          <div class="head">
            <span class="avatar big terra"><app-icon name="flag" [size]="34" /></span>
            <div class="grow">
              <div class="row">
                <h2 class="record-title">{{ targets[r.targetType] || r.targetType }} signalé{{ feminine(r) ? 'e' : '' }}</h2>
                <span class="pill {{ status.tone }}">{{ status.label }}</span>
              </div>
              <div class="row small muted facts">
                <span><app-icon name="alert" [size]="14" /> {{ reasons[r.reason] || r.reason }}</span>
                <span><app-icon name="user" [size]="14" /> par {{ r.reporterName || 'un utilisateur sans nom' }}</span>
                <span><app-icon name="clock" [size]="14" /> {{ r.createdAt | ago }}</span>
              </div>
            </div>
          </div>
        </section>

        <div class="split">
          <section class="card flush docs">
            <div class="card-header">
              <div class="card-title"><h2>Ce qui est signalé</h2></div>
              @if (d.target; as t) {
                @if (r.targetType === 'REVIEW') {
                  <div class="card-toolbar">
                    <strong>{{ t.rating }} étoile{{ (t.rating ?? 0) > 1 ? 's' : '' }}</strong>
                    @if (t.hidden) {
                      <span class="pill ink">Masqué dans l’app</span>
                    } @else {
                      <span class="pill green-soft">Visible dans l’app</span>
                    }
                  </div>
                }
              }
            </div>
            <div class="card-body">
              @if (d.target; as t) {
                <blockquote class="quote">{{ t.text || (r.targetLabel ?? 'Aucun texte') }}</blockquote>
                <div class="row small links">
                  @if (t.authorName) {
                    <span class="muted">
                      {{ authorRole(r) }} :
                      @if (t.authorId) {
                        <a [routerLink]="['/clients']" [queryParams]="{ id: t.authorId }">{{ t.authorName }}</a>
                      } @else {
                        {{ t.authorName }}
                      }
                    </span>
                  }
                  @if (t.businessId) {
                    <a [routerLink]="['/providers', t.businessId]">Fiche de l’entreprise {{ t.businessName }}</a>
                  }
                  @if (t.requestId) {
                    <a [routerLink]="['/requests', t.requestId]">Voir la demande</a>
                  }
                </div>
                @if (r.targetType === 'REVIEW' && auth.can('moderate')) {
                  <div class="row">
                    @if (t.hidden) {
                      <button type="button" class="btn small light-green" [disabled]="busy()" (click)="mode.set('restore')">
                        <app-icon name="eye" [size]="15" /> Rétablir l’avis
                      </button>
                    } @else {
                      <button type="button" class="btn small light-terra" [disabled]="busy()" (click)="mode.set('hide')">
                        <app-icon name="eye-off" [size]="15" /> Masquer l’avis
                      </button>
                    }
                  </div>
                }
              } @else {
                <div class="notice">Cette cible n’existe plus (supprimée ou anonymisée).</div>
              }

              <hr class="separator" />
              <h3>Signalement</h3>
              <div class="list-line" style="padding-top: 0">
                <span class="avatar terra"><app-icon name="message" [size]="18" /></span>
                <span class="grow">
                  <strong>{{ reasons[r.reason] || r.reason }}</strong>
                  <span class="small muted">{{ r.details || 'Pas de précision.' }}</span>
                </span>
                <span class="small muted">{{ r.createdAt | dayTime }}</span>
              </div>
            </div>
          </section>

          <section class="card flush decision">
            <div class="card-header"><div class="card-title"><h2>Décision</h2></div></div>
            <div class="card-body">
              @if (r.status === 'OPEN') {
                @if (auth.can('moderate')) {
                  <button type="button" class="btn green block" [disabled]="busy()" (click)="mode.set('resolve')">
                    <app-icon name="check-circle" [size]="18" /> Résoudre
                  </button>
                  <button type="button" class="btn light block" [disabled]="busy()" (click)="mode.set('dismiss')">Classer sans suite</button>
                  @if (r.openOnTarget > 1) {
                    <p class="small muted" style="margin: 0">
                      La décision clôt aussi les {{ r.openOnTarget - 1 }} autre{{ r.openOnTarget > 2 ? 's' : '' }} signalement{{ r.openOnTarget > 2 ? 's' : '' }}
                      ouvert{{ r.openOnTarget > 2 ? 's' : '' }} sur cette cible. Leurs auteurs sont prévenus.
                    </p>
                  } @else {
                    <p class="small muted" style="margin: 0">L’auteur du signalement est prévenu de la décision.</p>
                  }
                } @else {
                  <div class="notice">Votre rôle permet de consulter ce signalement, pas de décider.</div>
                }
              } @else {
                <div class="notice" [class.green]="r.status === 'RESOLVED'">
                  <strong>{{ status.label }}</strong> · {{ r.resolvedAt | dayTime }}
                  @if (d.resolutionNote) {
                    <div>Note : {{ d.resolutionNote }}</div>
                  }
                </div>
                <button type="button" class="btn block" (click)="next()">
                  Signalement suivant <app-icon name="arrow-right" [size]="17" />
                </button>
              }
              <hr class="separator" />
              <div class="account-links">
                <span class="small muted">Comptes concernés</span>
                <a [routerLink]="['/clients']" [queryParams]="{ id: r.reporterId }">
                  <app-icon name="user" [size]="16" /> Auteur du signalement
                </a>
                @if (d.target?.authorId; as authorId) {
                  <a [routerLink]="['/clients']" [queryParams]="{ id: authorId }">
                    <app-icon name="users" [size]="16" /> Compte {{ authorAccount(r) }} (suspendre, noter)
                  </a>
                }
                @if (d.target?.businessId; as businessId) {
                  <a [routerLink]="['/providers', businessId]">
                    <app-icon name="tools" [size]="16" /> Compte de l’entreprise (suspendre, noter)
                  </a>
                }
              </div>
            </div>
          </section>
        </div>

        @if (d.sameTarget.length) {
          <section class="card flush">
            <div class="card-header">
              <div class="card-title">
                <h3>Autres signalements sur cette cible</h3>
                <span class="muted">{{ d.sameTarget.length }}</span>
              </div>
            </div>
            <div class="card-body tight">
              @for (o of d.sameTarget; track o.id) {
                @let ob = o.status | badge: 'report';
                <a class="list-line" [routerLink]="['/reports', o.id]">
                  <span class="grow">
                    <strong>{{ reasons[o.reason] || o.reason }} · {{ o.reporterName || 'Sans nom' }}</strong>
                    @if (o.details) {
                      <span class="small muted">{{ o.details }}</span>
                    }
                  </span>
                  <span class="pill {{ ob.tone }}">{{ ob.label }}</span>
                  <span class="small muted">{{ o.createdAt | dayTime }}</span>
                </a>
              }
            </div>
          </section>
        }

        <section class="card flush">
          <div class="card-header"><div class="card-title"><h3>Historique</h3></div></div>
          <div class="card-body tight">
            <app-history-list [entries]="d.history" />
          </div>
        </section>
      }
    </div>

    @switch (mode()) {
      @case ('resolve') {
        <app-reason-dialog title="Résoudre le signalement" tone="green" confirmLabel="Résoudre"
          message="Des mesures ont été prises (avis masqué, compte suspendu…). La note reste interne ; l’auteur reçoit un message générique."
          fieldLabel="Note de résolution (facultative)" [required]="false" [presets]="resolveNotes" [busy]="busy()"
          (cancelled)="mode.set(null)" (confirmed)="decide('resolve', $event)" />
      }
      @case ('dismiss') {
        <app-reason-dialog title="Classer sans suite" confirmLabel="Classer sans suite"
          message="Aucun manquement relevé. La note reste interne ; l’auteur est prévenu que rien n’a été retenu."
          fieldLabel="Note (facultative)" [required]="false" [presets]="dismissNotes" [busy]="busy()"
          (cancelled)="mode.set(null)" (confirmed)="decide('dismiss', $event)" />
      }
      @case ('hide') {
        <app-reason-dialog title="Masquer l’avis" confirmLabel="Masquer"
          message="L’avis disparaît de l’app et ne compte plus dans la note de l’entreprise. Il pourra être rétabli."
          [presets]="hideReasons" [busy]="busy()"
          (cancelled)="mode.set(null)" (confirmed)="decide('hide', $event)" />
      }
      @case ('restore') {
        <app-reason-dialog title="Rétablir l’avis" tone="green" confirmLabel="Rétablir"
          message="L’avis redevient visible et compte de nouveau dans la note de l’entreprise."
          fieldLabel="Note (facultative)" [required]="false" [busy]="busy()"
          (cancelled)="mode.set(null)" (confirmed)="decide('restore', $event)" />
      }
    }
  `,
  styles: `
    .quote {
      margin: 0;
      padding: 16px 20px;
      border-left: 3px solid var(--terra);
      background: var(--gray-100);
      border-radius: 0 10px 10px 0;
      white-space: pre-wrap;
      font-size: 15px;
      line-height: 1.6;
    }
    .links {
      gap: 8px 18px;
    }
    .account-links {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .account-links a {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: 13.5px;
    }
  `,
})
export class ReportPage {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(AdminApi);
  private readonly router = inject(Router);

  readonly id = input.required<string>();

  protected readonly targets = REPORT_TARGETS;
  protected readonly reasons = REPORT_REASONS;
  protected readonly resolveNotes = ['Avis masqué', 'Compte suspendu', 'Prestataire averti', 'Client averti'];
  protected readonly dismissNotes = ['Aucun manquement constaté', 'Désaccord commercial', 'Signalement en double'];
  protected readonly hideReasons = ['Propos injurieux ou discriminants', 'Faux avis', 'Données personnelles', 'Hors sujet'];

  protected readonly detail = signal<ReportDetail | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly mode = signal<Mode | null>(null);

  constructor() {
    effect(() => {
      const id = Number(this.id());
      this.detail.set(null);
      this.mode.set(null);
      this.load(id);
    });
  }

  protected feminine(r: ReportRow): boolean {
    return r.targetType === 'REQUEST' || r.targetType === 'MISSION' || r.targetType === 'BUSINESS';
  }

  protected authorRole(r: ReportRow): string {
    switch (r.targetType) {
      case 'REVIEW':
        return 'Auteur de l’avis';
      case 'MESSAGE':
        return 'Expéditeur';
      case 'BUSINESS':
        return 'Gérant';
      default:
        return 'Client';
    }
  }

  /** « Compte … » : à qui appartient la cible signalée. */
  protected authorAccount(r: ReportRow): string {
    switch (r.targetType) {
      case 'REVIEW':
        return 'de l’auteur de l’avis';
      case 'MESSAGE':
        return 'de l’expéditeur';
      case 'BUSINESS':
        return 'du gérant';
      default:
        return 'du client';
    }
  }

  protected async decide(mode: Mode, text: string): Promise<void> {
    const d = this.detail();
    if (!d) return;
    const id = d.report.id;
    this.busy.set(true);
    try {
      switch (mode) {
        case 'resolve':
          this.detail.set(await this.api.resolveReport(id, text));
          break;
        case 'dismiss':
          this.detail.set(await this.api.dismissReport(id, text));
          break;
        case 'hide':
          await this.api.hideReview(d.report.targetId, text);
          this.detail.set(await this.api.report(id));
          break;
        case 'restore':
          await this.api.restoreReview(d.report.targetId, text);
          this.detail.set(await this.api.report(id));
          break;
      }
      this.mode.set(null);
      this.error.set(null);
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }

  /** Signalement ouvert suivant, sinon retour à la liste. */
  protected async next(): Promise<void> {
    const open = await this.api.reports({ status: 'OPEN' }).catch(() => []);
    const next = open.find((r) => r.id !== this.detail()?.report.id);
    await this.router.navigate(next ? ['/reports', next.id] : ['/reports']);
  }

  private async load(id: number): Promise<void> {
    try {
      this.detail.set(await this.api.report(id));
      this.error.set(null);
    } catch (e) {
      this.error.set(errorMessage(e));
    }
  }
}
