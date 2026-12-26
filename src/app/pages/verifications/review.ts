import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { AdminApi } from '../../core/admin-api';
import { AuthService, errorMessage } from '../../core/auth';
import { ReviewDetail } from '../../core/models';
import { AgoPipe, DayPipe, DayTimePipe, InitialsPipe, PhonePipe } from '../../shared/format';
import { HistoryList } from '../../shared/history-list';
import { BadgePipe, DOCUMENTS } from '../../shared/labels';
import { ReasonDialog } from '../../shared/reason-dialog';
import { Icon } from '../../shared/icon';

/** Examen d'un dossier : pièces, points de contrôle, décision (validation ou refus motivé), historique. */
@Component({
  selector: 'app-review',
  imports: [PhonePipe, RouterLink, AgoPipe, DayPipe, DayTimePipe, InitialsPipe, BadgePipe, ReasonDialog, HistoryList, Icon],
  styleUrl: './review.scss',
  template: `
    <div class="page">
      <a class="back" routerLink="/verifications"><app-icon name="arrow-left" [size]="15" /> File de vérification</a>
      @if (error()) {
        <div class="notice terra" role="alert">{{ error() }}</div>
      }
      @if (detail(); as d) {
        @let status = d.status | badge: 'provider';
        <section class="card">
          <div class="head">
            <span class="avatar big">{{ d.fullName || d.businessName | initials }}</span>
            <div class="grow">
              <div class="row">
                <h2 class="record-title">{{ d.fullName || d.businessName }}</h2>
                <span class="pill {{ status.tone }}">{{ status.label }}</span>
              </div>
              <div class="row small muted facts">
                <span><app-icon name="tools" [size]="14" /> {{ tradeLabels() }}</span>
                <span><app-icon name="pin" [size]="14" /> {{ d.radiusKm }} km</span>
                @if (d.yearsExperience) { <span><app-icon name="star" [size]="14" /> {{ d.yearsExperience }} ans d’expérience</span> }
                <span><app-icon name="calendar" [size]="14" /> inscrit {{ d.accountCreatedAt | ago }}</span>
              </div>
            </div>
          </div>
        </section>

        <div class="split">
          <section class="card flush docs">
            <div class="card-header">
              <div class="card-title">
                <h2>Pièces du dossier</h2>
                <span class="muted">{{ d.documents.length }} pièce{{ d.documents.length > 1 ? 's' : '' }} envoyée{{ d.documents.length > 1 ? 's' : '' }}</span>
              </div>
              @if (d.documents.length) {
                <div class="tabs" role="group" aria-label="Pièces du dossier">
                  @for (doc of d.documents; track doc.id; let i = $index) {
                    <button type="button" class="tab" [class.on]="i === docIndex()" [attr.aria-pressed]="i === docIndex()" (click)="docIndex.set(i)">
                      {{ documents[doc.type] || doc.type }}
                    </button>
                  }
                </div>
              }
            </div>
            <div class="card-body">
              <div class="viewer">
                @if (currentUrl(); as url) {
                  <a [href]="url" target="_blank" rel="noopener" title="Ouvrir en grand">
                    <img [src]="url" [alt]="currentLabel()" />
                  </a>
                } @else {
                  <span class="muted placeholder">
                    <app-icon name="image" [size]="36" />
                    @if (!d.documents.length) {
                      Aucune pièce
                    } @else if (currentDoc()?.erasedAt; as erasedAt) {
                      Pièce effacée le {{ erasedAt | day }}
                    } @else if (currentFailure(); as failure) {
                      <span role="alert">Pièce indisponible. {{ failure }}</span>
                    } @else if (auth.can('moderate')) {
                      Chargement de la pièce…
                    } @else {
                      Pièces réservées à la modération
                    }
                  </span>
                }
              </div>
              <div class="checks">
                @for (c of checks; track c; let i = $index) {
                  <label [class.on]="checked()[i]"><input type="checkbox" [checked]="checked()[i]" (change)="toggle(i)" /> {{ c }}</label>
                }
              </div>
            </div>
          </section>
          <section class="card flush decision">
            <div class="card-header"><div class="card-title"><h2>Décision</h2></div></div>
            <div class="card-body">
              @if (d.status === 'PENDING') {
                @if (auth.can('moderate')) {
                  <div class="progress-line">
                    <span class="small muted">Points de contrôle</span>
                    <strong class="small">{{ checkedCount() }}/{{ checks.length }}</strong>
                  </div>
                  <div class="bar" aria-hidden="true"><span [style.width.%]="(checkedCount() / checks.length) * 100"></span></div>
                  <button type="button" class="btn green block" [disabled]="busy() || !allChecked()" (click)="approve()">
                    <app-icon name="check-circle" [size]="18" /> Valider le prestataire
                  </button>
                  <button type="button" class="btn light-terra block" [disabled]="busy()" (click)="rejecting.set(true)">
                    Refuser ou demander un complément
                  </button>
                  @if (!allChecked()) {
                    <p class="small muted" style="margin: 0">Cochez les points de contrôle avant de valider.</p>
                  }
                } @else {
                  <div class="notice">Votre rôle permet de consulter ce dossier, pas de décider.</div>
                }
              } @else {
                <div class="notice" [class.green]="d.status === 'APPROVED'" [class.terra]="d.status === 'REJECTED'">
                  <strong>{{ d.status === 'APPROVED' ? 'Prestataire validé' : 'Dossier refusé' }}</strong>
                  @if (d.reviewedBy) { par {{ d.reviewedBy }} } · {{ d.reviewedAt | dayTime }}
                  @if (d.reason) {
                    <div>Motif : {{ d.reason }}</div>
                  }
                </div>
                <button type="button" class="btn block" (click)="next()">
                  Dossier suivant <app-icon name="arrow-right" [size]="17" />
                </button>
              }
              <div class="facts-list">
                <div class="info-line"><span>Téléphone vérifié par SMS</span><strong>{{ d.phone | phone }}</strong></div>
                <div class="info-line"><span>Envoyé le</span><strong>{{ d.submittedAt | day }}</strong></div>
                @if (d.previous.length) {
                  <div class="info-line"><span>Dossiers précédents</span><strong>{{ d.previous.length }}</strong></div>
                }
              </div>
              <a class="btn light block" [routerLink]="['/providers', d.businessId]">Fiche du prestataire</a>
            </div>
          </section>
        </div>
        @if (d.description) {
          <section class="card flush">
            <div class="card-header"><div class="card-title"><h3>Présentation</h3></div></div>
            <div class="card-body"><p style="margin: 0">{{ d.description }}</p></div>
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
    @if (rejecting()) {
      <app-reason-dialog
        title="Refuser le dossier"
        message="Le motif est envoyé au prestataire par SMS. Il pourra corriger son dossier depuis l’app."
        confirmLabel="Envoyer le refus"
        [presets]="reasons"
        [busy]="busy()"
        (cancelled)="rejecting.set(false)"
        (confirmed)="reject($event)"
      />
    }
  `,
})
export class ReviewPage {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(AdminApi);
  private readonly router = inject(Router);

  readonly id = input.required<string>();

  protected readonly documents = DOCUMENTS;
  protected readonly checks = [
    'Le nom correspond à la pièce',
    'Le visage correspond au selfie',
    'La pièce est en cours de validité',
    'Les photos sont nettes et complètes',
  ];
  protected readonly reasons = [
    'Pièce illisible ou coupée',
    'Selfie ne correspondant pas à la pièce',
    'Pièce expirée',
    'Photo de la pièce manquante',
  ];

  protected readonly detail = signal<ReviewDetail | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly rejecting = signal(false);
  protected readonly docIndex = signal(0);
  protected readonly checked = signal<boolean[]>([false, false, false, false]);
  private readonly urls = signal<Record<number, string>>({});
  private readonly failure = signal<{ documentId: number; message: string } | null>(null);

  protected readonly allChecked = computed(() => this.checked().every(Boolean));
  protected readonly checkedCount = computed(() => this.checked().filter(Boolean).length);
  protected readonly tradeLabels = computed(() => this.detail()?.trades.map((t) => t.label).join(', ') || 'Aucun métier');
  protected readonly currentDoc = computed(() => this.detail()?.documents[this.docIndex()] ?? null);
  protected readonly currentUrl = computed(() => {
    const doc = this.currentDoc();
    return doc ? (this.urls()[doc.id] ?? null) : null;
  });
  protected readonly currentFailure = computed(() => {
    const failure = this.failure();
    return failure && failure.documentId === this.currentDoc()?.id ? failure.message : null;
  });
  protected readonly currentLabel = computed(() => {
    const doc = this.currentDoc();
    return doc ? (DOCUMENTS[doc.type] ?? doc.type) : '';
  });

  constructor() {
    effect(() => {
      const id = Number(this.id());
      this.detail.set(null);
      this.docIndex.set(0);
      this.checked.set([false, false, false, false]);
      this.load(id);
    });
    // Les pièces s'ouvrent par une URL signée, demandée à l'affichage de chacune : réservé à la modération et tracé.
    // Une pièce effacée n'a plus de fichier à demander ; une pièce qui n'a pas pu s'ouvrir est redemandée quand on y revient.
    effect(() => {
      const doc = this.currentDoc();
      if (doc && !doc.erasedAt && this.auth.can('moderate') && !this.urls()[doc.id]) {
        this.failure.set(null);
        this.api
          .documentUrl(doc.id)
          .then((url) => this.urls.update((u) => ({ ...u, [doc.id]: url })))
          .catch((e) => this.failure.set({ documentId: doc.id, message: errorMessage(e) }));
      }
    });
  }

  protected toggle(i: number): void {
    this.checked.update((c) => c.map((v, j) => (j === i ? !v : v)));
  }

  protected approve(): void {
    this.decide(() => this.api.approve(this.detail()!.id));
  }

  protected reject(reason: string): void {
    this.decide(() => this.api.reject(this.detail()!.id, reason)).then(() => this.rejecting.set(false));
  }

  /** Dossier en attente suivant, sinon retour à la file. */
  protected async next(): Promise<void> {
    const pending = await this.api.verifications('PENDING', '').catch(() => []);
    const next = pending.find((p) => p.id !== this.detail()?.id);
    await this.router.navigate(next ? ['/verifications', next.id] : ['/verifications']);
  }

  private async decide(action: () => Promise<ReviewDetail>): Promise<void> {
    this.busy.set(true);
    try {
      this.detail.set(await action());
      this.error.set(null);
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }

  private async load(id: number): Promise<void> {
    try {
      this.detail.set(await this.api.verification(id));
      this.error.set(null);
    } catch (e) {
      this.error.set(errorMessage(e));
    }
  }
}
