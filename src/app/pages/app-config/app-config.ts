import { Component, computed, inject, signal } from '@angular/core';

import { AdminApi } from '../../core/admin-api';
import { AuthService, errorMessage } from '../../core/auth';
import { AppConfig, AppConfigChanges, JournalEntry } from '../../core/models';
import { Dialog } from '../../shared/dialog';
import { compareVersions, Draft, draftOf, problems } from './app-config-draft';
import { AppConfigForm } from './app-config-form';
import { AppConfigSummary } from './app-config-summary';

/**
 * Configuration à distance de l'app mobile : version minimale (mise à jour imposée), dernière version (mise à jour
 * proposée), maintenance et liens des boutiques. L'app la relit toutes les 5 minutes et à chaque retour au premier plan.
 * Toute l'équipe la consulte ; seul le super admin la modifie, et chaque modification est au journal.
 */
@Component({
  selector: 'app-app-config',
  imports: [Dialog, AppConfigForm, AppConfigSummary],
  styleUrl: './app-config.scss',
  template: `
    <div class="page">
      <p class="page-intro">Versions et maintenance de l’app mobile, sans la republier. Les téléphones la relisent toutes les 5 minutes et à chaque ouverture de l’app.</p>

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
          <app-config-form [draft]="d" [updatedAt]="updatedAt()" [canEdit]="canEdit()" [problems]="problems()"
            [dirty]="dirty()" [busy]="busy()" (changed)="patch($event)" (resetRequested)="reset()" (submitted)="askSave()" />

          <app-config-summary [effects]="effects()" [history]="history()" [showHistory]="canEdit()" />
        </div>
      } @else if (!error()) {
        <p class="muted">Chargement…</p>
      }

      @if (confirming()) {
        <app-dialog heading="Bloquer l’app pour des utilisateurs ?" (closed)="confirming.set(false)">
          <div class="notice terra">
            @for (w of warnings(); track w) {
              <p style="margin: 0 0 6px">{{ w }}</p>
            }
            L’effet arrive sur les téléphones dans les 5 minutes.
          </div>
          <ng-container dialogFooter>
            <button type="button" class="btn light" autofocus [disabled]="busy()" (click)="confirming.set(false)">
              Annuler
            </button>
            <button type="button" class="btn terra" [disabled]="busy()" (click)="save()">Confirmer</button>
          </ng-container>
        </app-dialog>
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

  /** Saisie dans le formulaire : le brouillon reçoit les champs modifiés. */
  protected patch(changes: Partial<Draft>): void {
    const d = this.draft();
    if (d) this.draft.set({ ...d, ...changes });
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
