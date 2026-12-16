import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { AdminApi } from '../../core/admin-api';
import { AuthService, errorMessage } from '../../core/auth';
import { AppConfig, AppConfigChanges, JournalEntry } from '../../core/models';
import { AgoPipe, DayTimePipe } from '../../shared/format';
import { Icon } from '../../shared/icon';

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
interface Draft {
  minVersion: string;
  latestVersion: string;
  maintenance: boolean;
  maintenanceMessage: string;
  androidStoreUrl: string;
  iosStoreUrl: string;
}

function draftOf(c: AppConfig): Draft {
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

/**
 * Configuration à distance de l'app mobile : version minimale (mise à jour imposée), dernière version (mise à jour
 * proposée), maintenance et liens des boutiques. L'app la relit toutes les 5 minutes et à chaque retour au premier plan.
 * Toute l'équipe la consulte ; seul le super admin la modifie, et chaque modification est au journal.
 */
@Component({
  selector: 'app-app-config',
  imports: [FormsModule, AgoPipe, DayTimePipe, Icon],
  styles: `
    .layout {
      display: grid;
      grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
      gap: 24px;
      align-items: start;
    }
    .row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
    }
    .toggle {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 16px;
      padding: 14px;
      border: 1px solid var(--line);
      border-radius: 10px;
    }
    .toggle.on {
      border-color: var(--terra);
      background: var(--terra-light);
    }
    .toggle strong {
      display: block;
      font-size: 14px;
    }
    .hint {
      font-size: 12px;
      color: var(--muted);
    }
    .counter {
      align-self: flex-end;
      font-size: 12px;
      color: var(--muted);
    }
    .effects {
      margin: 0;
      padding-left: 18px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      font-size: 13.5px;
    }
    .entry {
      display: flex;
      flex-direction: column;
      gap: 4px;
      padding: 12px 0;
      border-bottom: 1px dashed var(--line);
    }
    .entry:last-child {
      border-bottom: 0;
    }
    .entry p {
      margin: 0;
      font-size: 13px;
      color: var(--ink-soft);
      overflow-wrap: anywhere;
    }
    @media (max-width: 1100px) {
      .layout {
        grid-template-columns: 1fr;
      }
    }
    @media (max-width: 600px) {
      .row {
        grid-template-columns: 1fr;
      }
    }
  `,
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Configuration de l’app</h1>
          <p class="muted">
            Versions et maintenance de l’app mobile, sans la republier. Les téléphones la relisent
            toutes les 5 minutes et à chaque ouverture de l’app.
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
        <div class="notice">Seul un super admin peut modifier cette configuration.</div>
      }

      @if (draft(); as d) {
        <div class="layout">
          <form class="card flush" (ngSubmit)="askSave()">
            <div class="card-header">
              <div class="card-title">
                <h2>Réglages</h2>
                @if (updatedAt()) {
                  <span class="muted"
                    >Modifiés le {{ updatedAt()! | dayTime }} ({{ updatedAt()! | ago }})</span
                  >
                }
              </div>
            </div>
            <div class="card-body">
              <div class="toggle" [class.on]="d.maintenance">
                <span>
                  <strong>Mode maintenance</strong>
                  <span class="hint"
                    >L’app affiche le message ci-dessous à la place de ses écrans, pour tout le
                    monde.</span
                  >
                </span>
                <button
                  type="button"
                  class="switch"
                  role="switch"
                  [attr.aria-checked]="d.maintenance"
                  aria-label="Mode maintenance"
                  [disabled]="!canEdit()"
                  (click)="set('maintenance', !d.maintenance)"
                >
                  <span></span>
                </button>
              </div>
              <label class="field">
                Message de maintenance
                <textarea
                  name="maintenanceMessage"
                  rows="3"
                  maxlength="300"
                  [disabled]="!canEdit()"
                  [ngModel]="d.maintenanceMessage"
                  (ngModelChange)="set('maintenanceMessage', $event)"
                  placeholder="Nous améliorons le service. Retour vers 14 h."
                ></textarea>
                <span class="counter"
                  >{{ d.maintenanceMessage.length }}/300 · vide : message par défaut</span
                >
              </label>

              <div class="row">
                <label class="field">
                  Version minimale
                  <input
                    name="minVersion"
                    required
                    maxlength="20"
                    [disabled]="!canEdit()"
                    [ngModel]="d.minVersion"
                    (ngModelChange)="set('minVersion', $event)"
                    placeholder="1.0.0"
                  />
                  <span class="hint">En dessous, la mise à jour est imposée.</span>
                </label>
                <label class="field">
                  Dernière version
                  <input
                    name="latestVersion"
                    maxlength="20"
                    [disabled]="!canEdit()"
                    [ngModel]="d.latestVersion"
                    (ngModelChange)="set('latestVersion', $event)"
                    placeholder="1.2.0"
                  />
                  <span class="hint">En dessous, elle est seulement proposée.</span>
                </label>
              </div>

              <label class="field">
                Lien Play Store
                <input
                  name="androidStoreUrl"
                  type="url"
                  maxlength="300"
                  [disabled]="!canEdit()"
                  [ngModel]="d.androidStoreUrl"
                  (ngModelChange)="set('androidStoreUrl', $event)"
                  placeholder="https://play.google.com/store/apps/details?id=…"
                />
              </label>
              <label class="field">
                Lien App Store
                <input
                  name="iosStoreUrl"
                  type="url"
                  maxlength="300"
                  [disabled]="!canEdit()"
                  [ngModel]="d.iosStoreUrl"
                  (ngModelChange)="set('iosStoreUrl', $event)"
                  placeholder="https://apps.apple.com/app/id…"
                />
                <span class="hint"
                  >Sans lien, l’écran de mise à jour n’a pas de bouton pour ouvrir la
                  boutique.</span
                >
              </label>

              @for (p of problems(); track p) {
                <div class="notice terra small">{{ p }}</div>
              }
            </div>
            @if (canEdit()) {
              <div class="card-footer" style="justify-content: flex-end; gap: 8px">
                <button
                  type="button"
                  class="btn light"
                  [disabled]="!dirty() || busy()"
                  (click)="reset()"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  class="btn green"
                  [disabled]="!dirty() || problems().length > 0 || busy()"
                >
                  <app-icon name="check" [size]="16" /> Enregistrer
                </button>
              </div>
            }
          </form>

          <div style="display: flex; flex-direction: column; gap: 24px">
            <section class="card flush">
              <div class="card-header">
                <div class="card-title">
                  <h3>Ce que voient les utilisateurs</h3>
                  <span class="muted">Avec ces réglages</span>
                </div>
              </div>
              <div class="card-body">
                <ul class="effects">
                  @for (e of effects(); track e) {
                    <li>{{ e }}</li>
                  }
                </ul>
              </div>
            </section>

            @if (canEdit()) {
              <section class="card flush">
                <div class="card-header">
                  <div class="card-title">
                    <h3>Dernières modifications</h3>
                    <span class="muted">Au journal</span>
                  </div>
                </div>
                <div class="card-body">
                  @for (h of history(); track h.id) {
                    <div class="entry">
                      <p>{{ h.note }}</p>
                      <span class="small muted"
                        >{{ h.staffName || 'Équipe' }} · {{ h.createdAt | dayTime }} ({{
                          h.createdAt | ago
                        }})</span
                      >
                    </div>
                  } @empty {
                    <p class="muted" style="margin: 0">Aucune modification pour l’instant.</p>
                  }
                </div>
              </section>
            }
          </div>
        </div>
      } @else if (!error()) {
        <p class="muted">Chargement…</p>
      }

      @if (confirming()) {
        <div class="dialog-backdrop" (click)="confirming.set(false)">
          <div
            class="dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Confirmer la modification"
            (click)="$event.stopPropagation()"
          >
            <div class="dialog-header">
              <h2>Bloquer l’app pour des utilisateurs ?</h2>
              <button
                type="button"
                class="btn icon small ghost"
                aria-label="Fermer"
                (click)="confirming.set(false)"
              >
                <app-icon name="close" [size]="18" />
              </button>
            </div>
            <div class="dialog-body">
              <div class="notice terra">
                @for (w of warnings(); track w) {
                  <p style="margin: 0 0 6px">{{ w }}</p>
                }
                L’effet arrive sur les téléphones dans les 5 minutes.
              </div>
            </div>
            <div class="dialog-footer">
              <button
                type="button"
                class="btn light"
                [disabled]="busy()"
                (click)="confirming.set(false)"
              >
                Annuler
              </button>
              <button type="button" class="btn terra" [disabled]="busy()" (click)="save()">
                Confirmer
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class AppConfigPage {
  private readonly api = inject(AdminApi);
  private readonly auth = inject(AuthService);

  protected readonly canEdit = computed(() => this.auth.can('admin'));
  private readonly current = signal<AppConfig | null>(null);
  protected readonly draft = signal<Draft | null>(null);
  protected readonly updatedAt = signal<string | null>(null);
  protected readonly history = signal<JournalEntry[]>([]);
  protected readonly confirming = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly saved = signal<string | null>(null);

  protected readonly problems = computed(() => {
    const d = this.draft();
    return d ? problems(d) : [];
  });
  protected readonly changes = computed<AppConfigChanges>(() => {
    const c = this.current();
    const d = this.draft();
    if (!c || !d) return {};
    const before = draftOf(c);
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(d) as (keyof Draft)[]) {
      const value = typeof d[key] === 'string' ? (d[key] as string).trim() : d[key];
      if (value !== before[key]) out[key] = value;
    }
    return out as AppConfigChanges;
  });
  protected readonly dirty = computed(() => Object.keys(this.changes()).length > 0);

  /** Ce qui bloque des utilisateurs : maintenance activée, version minimale relevée. */
  protected readonly warnings = computed(() => {
    const c = this.current();
    const ch = this.changes();
    const out: string[] = [];
    if (ch.maintenance === true)
      out.push('L’app sera remplacée par l’écran de maintenance, pour tout le monde.');
    if (c && ch.minVersion && compareVersions(ch.minVersion, c.minVersion) > 0)
      out.push(`Les versions avant ${ch.minVersion} ne pourront plus s’ouvrir sans mise à jour.`);
    return out;
  });

  protected readonly effects = computed(() => {
    const d = this.draft();
    if (!d) return [];
    if (d.maintenance) {
      return [
        `Maintenance : l’app affiche « ${d.maintenanceMessage.trim() || 'Nous améliorons le service. Réessayez dans quelques minutes.'} »`,
        'L’API continue de répondre, back-office compris.',
      ];
    }
    const out = [];
    const min = d.minVersion.trim();
    out.push(
      min && min !== '0.0.0' && min !== '0'
        ? `Avant ${min} : mise à jour imposée.`
        : 'Aucune version n’est bloquée.',
    );
    const latest = d.latestVersion.trim();
    if (latest)
      out.push(`Avant ${latest} : un bandeau propose la mise à jour, que l’on peut fermer.`);
    if (!d.androidStoreUrl.trim() || !d.iosStoreUrl.trim())
      out.push(
        'Une boutique sans lien : sur ce téléphone, la mise à jour ne peut pas être ouverte depuis l’app.',
      );
    return out;
  });

  constructor() {
    this.load();
  }

  protected set<K extends keyof Draft>(key: K, value: Draft[K]): void {
    const d = this.draft();
    if (d) this.draft.set({ ...d, [key]: value });
    this.saved.set(null);
  }

  protected reset(): void {
    const c = this.current();
    if (c) this.draft.set(draftOf(c));
  }

  protected askSave(): void {
    if (!this.dirty() || this.problems().length) return;
    if (this.warnings().length) this.confirming.set(true);
    else this.save();
  }

  protected async save(): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      const result = await this.api.updateAppConfig(this.changes());
      this.apply(result.config, result.updatedAt);
      this.saved.set('Configuration enregistrée. Les téléphones la reçoivent dans les 5 minutes.');
      this.loadHistory();
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.confirming.set(false);
      this.busy.set(false);
    }
  }

  private apply(config: AppConfig, updatedAt: string): void {
    this.current.set(config);
    this.draft.set(draftOf(config));
    this.updatedAt.set(updatedAt);
  }

  private load(): void {
    this.api.appConfig().then(
      (r) => this.apply(r.config, r.updatedAt),
      (e) => this.error.set(errorMessage(e)),
    );
    this.loadHistory();
  }

  private loadHistory(): void {
    if (!this.canEdit()) return;
    this.api.journal({ targetType: 'APP_CONFIG', limit: 10 }).then(
      (h) => this.history.set(h),
      () => undefined,
    );
  }
}
