import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { AdminApi } from '../../core/admin-api';
import { AuthService, errorMessage } from '../../core/auth';
import { AdminLegalDocument, LegalDraft, LegalKind } from '../../core/models';
import { AgoPipe, DayTimePipe } from '../../shared/format';
import { Icon } from '../../shared/icon';

export const KINDS: { kind: LegalKind; label: string }[] = [
  { kind: 'TERMS', label: 'Conditions d’utilisation' },
  { kind: 'PRIVACY', label: 'Politique de confidentialité' },
];

/** Problèmes de saisie d'une nouvelle version ; vide si elle peut partir. */
export function draftProblems(d: LegalDraft): string[] {
  const out: string[] = [];
  if (!d.title.trim()) out.push('Donnez un titre au texte.');
  else if (d.title.trim().length > 160) out.push('Le titre dépasse 160 caractères.');
  if (d.summary.trim().length > 500) out.push('Le résumé dépasse 500 caractères.');
  if (!d.content.trim()) out.push('Le texte est vide.');
  else if (d.content.length > 100_000) out.push('Le texte dépasse 100 000 caractères.');
  return out;
}

/**
 * Textes légaux de l'app : conditions d'utilisation et politique de confidentialité, versionnés.
 * Publier une version la met en vigueur tout de suite : chaque utilisateur doit l'accepter à sa prochaine ouverture
 * de l'app. Toute l'équipe consulte ; seul le super admin publie.
 */
@Component({
  selector: 'app-legal',
  imports: [FormsModule, AgoPipe, DayTimePipe, Icon],
  styles: `
    .kinds {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 24px;
      align-items: start;
    }
    .version {
      display: flex;
      flex-direction: column;
      gap: 4px;
      padding: 12px 0;
      border-bottom: 1px dashed var(--line);
    }
    .version:last-child {
      border-bottom: 0;
    }
    .version-head {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .version p {
      margin: 0;
      font-size: 13px;
      color: var(--ink-soft);
    }
    .tag {
      font-size: 11.5px;
      font-weight: 600;
      padding: 2px 8px;
      border-radius: 999px;
      background: var(--green-light);
      color: var(--green-dark);
    }
    .reader {
      white-space: pre-wrap;
      font-size: 13.5px;
      line-height: 1.55;
      max-height: 60vh;
      overflow: auto;
      margin: 0;
    }
    textarea.content {
      min-height: 320px;
      font-family: inherit;
    }
    .counter {
      align-self: flex-end;
      font-size: 12px;
      color: var(--muted);
    }
    .dialog.wide {
      width: min(860px, calc(100vw - 32px));
    }
    @media (max-width: 1000px) {
      .kinds {
        grid-template-columns: 1fr;
      }
    }
  `,
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Textes légaux</h1>
          <p class="muted">
            Conditions d’utilisation et politique de confidentialité de l’app. Chaque nouvelle
            version doit être acceptée par tous les utilisateurs à leur prochaine ouverture de
            l’app.
          </p>
        </div>
      </div>

      @if (saved()) {
        <div class="notice green" role="status">{{ saved() }}</div>
      }
      @if (error()) {
        <div class="notice terra" role="alert">{{ error() }}</div>
      }
      @if (!canEdit()) {
        <div class="notice">Seul un super admin peut publier un texte.</div>
      }

      @if (documents(); as docs) {
        <div class="kinds">
          @for (k of kinds; track k.kind) {
            <section class="card flush">
              <div class="card-header">
                <div class="card-title">
                  <h2>{{ k.label }}</h2>
                  <span class="muted">{{
                    versionsOf(k.kind).length
                      ? 'v' + versionsOf(k.kind)[0].document.version + ' en vigueur'
                      : 'Pas encore publié'
                  }}</span>
                </div>
                @if (canEdit()) {
                  <button type="button" class="btn green small" (click)="startDraft(k.kind)">
                    <app-icon name="plus" [size]="16" /> Nouvelle version
                  </button>
                }
              </div>
              <div class="card-body">
                @for (v of versionsOf(k.kind); track v.document.id) {
                  <div class="version">
                    <div class="version-head">
                      <strong>v{{ v.document.version }} · {{ v.document.title }}</strong>
                      @if (v.current) {
                        <span class="tag">En vigueur</span>
                      }
                    </div>
                    @if (v.document.summary) {
                      <p>{{ v.document.summary }}</p>
                    }
                    <span class="small muted">
                      Publiée le {{ v.document.publishedAt | dayTime }} ({{
                        v.document.publishedAt | ago
                      }}) · {{ v.acceptances }} acceptation{{ v.acceptances > 1 ? 's' : '' }}
                    </span>
                    <div>
                      <button type="button" class="btn ghost small" (click)="reading.set(v)">
                        Lire
                      </button>
                    </div>
                  </div>
                } @empty {
                  <p class="muted" style="margin: 0">
                    Tant qu’aucun texte n’est publié, l’app ne demande rien aux utilisateurs.
                  </p>
                }
              </div>
            </section>
          }
        </div>
      } @else if (!error()) {
        <p class="muted">Chargement…</p>
      }

      @if (reading(); as r) {
        <div class="dialog-backdrop" (click)="reading.set(null)">
          <div
            class="dialog wide"
            role="dialog"
            aria-modal="true"
            [attr.aria-label]="r.document.title"
            (click)="$event.stopPropagation()"
          >
            <div class="dialog-header">
              <h2>{{ r.document.title }} · v{{ r.document.version }}</h2>
              <button
                type="button"
                class="btn icon small ghost"
                aria-label="Fermer"
                (click)="reading.set(null)"
              >
                <app-icon name="close" [size]="18" />
              </button>
            </div>
            <div class="dialog-body">
              <pre class="reader">{{ r.document.content }}</pre>
            </div>
          </div>
        </div>
      }

      @if (draft(); as d) {
        <div class="dialog-backdrop">
          <form
            class="dialog wide"
            role="dialog"
            aria-modal="true"
            aria-label="Nouvelle version"
            (ngSubmit)="publish()"
          >
            <div class="dialog-header">
              <h2>{{ labelOf(d.kind) }} : version {{ nextVersion(d.kind) }}</h2>
              <button
                type="button"
                class="btn icon small ghost"
                aria-label="Fermer"
                [disabled]="busy()"
                (click)="draft.set(null)"
              >
                <app-icon name="close" [size]="18" />
              </button>
            </div>
            <div class="dialog-body" style="display: flex; flex-direction: column; gap: 12px">
              <label class="field">
                Titre
                <input
                  name="title"
                  maxlength="160"
                  required
                  [ngModel]="d.title"
                  (ngModelChange)="set('title', $event)"
                />
              </label>
              <label class="field">
                Ce qui change (montré aux utilisateurs)
                <textarea
                  name="summary"
                  rows="2"
                  maxlength="500"
                  [ngModel]="d.summary"
                  (ngModelChange)="set('summary', $event)"
                  placeholder="Nouvelles règles d’annulation d’une mission."
                ></textarea>
                <span class="counter">{{ d.summary.length }}/500</span>
              </label>
              <label class="field">
                Texte complet
                <textarea
                  class="content"
                  name="content"
                  required
                  [ngModel]="d.content"
                  (ngModelChange)="set('content', $event)"
                ></textarea>
              </label>
              @for (p of problems(); track p) {
                <div class="notice terra small">{{ p }}</div>
              }
              <div class="notice">
                Publiée, cette version est en vigueur tout de suite : l’app demandera à chaque
                utilisateur de l’accepter avant de continuer. Une version publiée ne peut plus être
                modifiée.
              </div>
            </div>
            <div class="dialog-footer">
              <button type="button" class="btn light" [disabled]="busy()" (click)="draft.set(null)">
                Annuler
              </button>
              <button type="submit" class="btn green" [disabled]="problems().length > 0 || busy()">
                <app-icon name="check" [size]="16" /> Publier la version {{ nextVersion(d.kind) }}
              </button>
            </div>
          </form>
        </div>
      }
    </div>
  `,
})
export class LegalPage {
  private readonly api = inject(AdminApi);
  private readonly auth = inject(AuthService);

  protected readonly kinds = KINDS;
  protected readonly canEdit = computed(() => this.auth.can('admin'));
  protected readonly documents = signal<AdminLegalDocument[] | null>(null);
  protected readonly reading = signal<AdminLegalDocument | null>(null);
  protected readonly draft = signal<LegalDraft | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly saved = signal<string | null>(null);
  protected readonly problems = computed(() => {
    const d = this.draft();
    return d ? draftProblems(d) : [];
  });

  constructor() {
    this.load();
  }

  /** Versions d'un texte, la plus récente d'abord. */
  protected versionsOf(kind: LegalKind): AdminLegalDocument[] {
    return (this.documents() ?? []).filter((d) => d.document.kind === kind);
  }

  protected labelOf(kind: LegalKind): string {
    return KINDS.find((k) => k.kind === kind)?.label ?? kind;
  }

  protected nextVersion(kind: LegalKind): number {
    return (this.versionsOf(kind)[0]?.document.version ?? 0) + 1;
  }

  /** Nouvelle version, partant de la version en vigueur pour n'en changer que ce qui doit l'être. */
  protected startDraft(kind: LegalKind): void {
    const current = this.versionsOf(kind)[0]?.document;
    this.saved.set(null);
    this.draft.set({
      kind,
      title: current?.title ?? this.labelOf(kind),
      summary: '',
      content: current?.content ?? '',
    });
  }

  protected set<K extends keyof LegalDraft>(key: K, value: LegalDraft[K]): void {
    const d = this.draft();
    if (d) this.draft.set({ ...d, [key]: value });
  }

  protected async publish(): Promise<void> {
    const d = this.draft();
    if (!d || this.problems().length) return;
    this.busy.set(true);
    this.error.set(null);
    try {
      const published = await this.api.publishLegal({
        kind: d.kind,
        title: d.title.trim(),
        summary: d.summary.trim(),
        content: d.content.trim(),
      });
      this.draft.set(null);
      this.saved.set(
        `${this.labelOf(d.kind)} v${published.document.version} publiée : les utilisateurs l’accepteront à leur prochaine ouverture de l’app.`,
      );
      this.load();
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }

  private load(): void {
    this.api.legalDocuments().then(
      (docs) => this.documents.set(docs),
      (e) => this.error.set(errorMessage(e)),
    );
  }
}
