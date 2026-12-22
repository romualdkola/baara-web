import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { AdminApi } from '../../core/admin-api';
import { AuthService, errorMessage } from '../../core/auth';
import { TradeRow } from '../../core/models';
import { Icon } from '../../shared/icon';
import { ToolbarActions } from '../../shared/toolbar';

/**
 * Métiers proposés aux clients et aux prestataires, par famille. Un métier masqué n'accepte plus de nouvelles
 * demandes ; les demandes existantes ne bougent pas. Seul le super admin modifie le catalogue.
 */
@Component({
  selector: 'app-trades',
  imports: [FormsModule, Icon, ToolbarActions],
  styleUrl: './trades.scss',
  template: `
    <div class="page">
      <p class="page-intro">Les métiers proposés aux clients et aux prestataires. Un métier masqué n’accepte plus de nouvelles demandes.</p>
      <ng-template appToolbar>
        @if (canEdit()) {
          <button type="button" class="btn green" (click)="toggleForm()">
            <app-icon name="plus" [size]="17" /> Ajouter un métier
          </button>
        }
      </ng-template>

      @if (adding()) {
        <form class="card flush" (ngSubmit)="add()">
          <div class="card-header">
            <div class="card-title"><h2>Nouveau métier</h2></div>
          </div>
          <div class="card-body">
            <div class="row add-row">
              <label class="field">Famille
                <input name="family" list="families" required [(ngModel)]="newFamily" placeholder="Maison" />
                <datalist id="families">
                  @for (g of groups(); track g.family) {
                    <option [value]="g.family"></option>
                  }
                </datalist>
              </label>
              <label class="field grow">Métier
                <input name="label" required maxlength="100" [(ngModel)]="newLabel" placeholder="Vitrerie" />
              </label>
              <button class="btn green" type="submit" [disabled]="busy() || !newFamily.trim() || !newLabel.trim()">Ajouter</button>
            </div>
          </div>
        </form>
      }

      @if (error()) {
        <div class="notice terra" role="alert">{{ error() }}</div>
      }
      @if (merged()) {
        <div class="notice green" role="status">{{ merged() }}</div>
      }

      @if (merging(); as m) {
        <div class="dialog-backdrop" (click)="merging.set(null)">
          <div class="dialog" role="dialog" aria-modal="true" aria-label="Fusionner un métier" (click)="$event.stopPropagation()">
            <div class="dialog-header">
              <h2>Fusionner « {{ m.label }} »</h2>
              <button type="button" class="btn icon small ghost" aria-label="Fermer" (click)="merging.set(null)">
                <app-icon name="close" [size]="18" />
              </button>
            </div>
            <div class="dialog-body">
              <p class="muted" style="margin: 0">
                Pour un métier en double. Ses {{ m.requestCount }} demande{{ m.requestCount > 1 ? 's' : '' }} et
                {{ m.providerCount }} prestataire{{ m.providerCount > 1 ? 's' : '' }} passent dans le métier choisi,
                puis « {{ m.label }} » est supprimé.
              </p>
              <label class="field">Fusionner dans
                <select [(ngModel)]="mergeInto" name="into">
                  <option [ngValue]="null" disabled>Choisir un métier</option>
                  @for (g of groups(); track g.family) {
                    <optgroup [label]="g.family">
                      @for (t of g.trades; track t.id) {
                        @if (t.id !== m.id) {
                          <option [ngValue]="t.id">{{ t.label }}{{ t.active ? '' : ' (masqué)' }}</option>
                        }
                      }
                    </optgroup>
                  }
                </select>
              </label>
              <div class="notice">Irréversible : le métier fusionné disparaît du catalogue et de l’app.</div>
            </div>
            <div class="dialog-footer">
              <button type="button" class="btn light" [disabled]="busy()" (click)="merging.set(null)">Annuler</button>
              <button type="button" class="btn terra" [disabled]="busy() || mergeInto === null" (click)="merge(m)">Fusionner</button>
            </div>
          </div>
        </div>
      }

      @if (pending().length) {
        <section class="card flush pending">
          <div class="card-header">
            <div class="card-title">
              <h2>À valider</h2>
              <span class="pill yellow">{{ pending().length }}</span>
            </div>
            <span class="muted small">Proposés par des artisans, déjà utilisables. Renommez ou fusionnez un doublon avant de valider.</span>
          </div>
          <div class="card-body">
            <div class="trades">
              @for (t of pending(); track t.id) {
                <div class="trade">
                  @if (editingId() === t.id) {
                    <input class="grow" [attr.aria-label]="'Nouveau nom de ' + t.label" [(ngModel)]="editLabel"
                      (keydown.enter)="rename(t)" (keydown.escape)="editingId.set(null)" />
                    <button type="button" class="btn small icon green" aria-label="Valider le nom" (click)="rename(t)">
                      <app-icon name="check" [size]="16" />
                    </button>
                  } @else {
                    <span class="avatar yellow"><app-icon name="sparkle" [size]="18" /></span>
                    <span class="grow">
                      <strong>{{ t.label }}</strong>
                      <span class="small muted">{{ t.family }} · proposé par {{ t.proposedBy || 'un artisan' }} ·
                        {{ t.providerCount }} prestataire{{ t.providerCount > 1 ? 's' : '' }}</span>
                    </span>
                    @if (canEdit()) {
                      <button type="button" class="btn small icon ghost" [attr.aria-label]="'Renommer ' + t.label"
                        title="Renommer" (click)="startRename(t)">
                        <app-icon name="edit" [size]="16" />
                      </button>
                      <button type="button" class="btn small icon ghost" [attr.aria-label]="'Fusionner ' + t.label + ' dans un autre métier'"
                        title="Fusionner dans un autre métier" (click)="startMerge(t)">
                        <app-icon name="layers" [size]="16" />
                      </button>
                      <button type="button" class="btn small green" [disabled]="busy()" (click)="approve(t)">Valider</button>
                    }
                  }
                </div>
              }
            </div>
          </div>
        </section>
      }

      @for (g of groups(); track g.family) {
        <section class="card flush">
          <div class="card-header">
            <div class="card-title">
              <h2>{{ g.family }}</h2>
              <span class="muted">{{ g.trades.length }} métier{{ g.trades.length > 1 ? 's' : '' }}</span>
            </div>
          </div>
          <div class="card-body">
            <div class="trades">
              @for (t of g.trades; track t.id) {
                <div class="trade" [class.off]="!t.active">
                  @if (editingId() === t.id) {
                    <input class="grow" [attr.aria-label]="'Nouveau nom de ' + t.label" [(ngModel)]="editLabel"
                      (keydown.enter)="rename(t)" (keydown.escape)="editingId.set(null)" />
                    <button type="button" class="btn small icon green" aria-label="Valider" (click)="rename(t)">
                      <app-icon name="check" [size]="16" />
                    </button>
                  } @else {
                    <span class="avatar green"><app-icon name="tools" [size]="18" /></span>
                    <span class="grow">
                      <strong>{{ t.label }}</strong>
                      <span class="small muted">{{ t.providerCount }} prestataire{{ t.providerCount > 1 ? 's' : '' }} ·
                        {{ t.requestCount }} demande{{ t.requestCount > 1 ? 's' : '' }}</span>
                    </span>
                    @if (canEdit()) {
                      <button type="button" class="btn small icon ghost" [attr.aria-label]="'Renommer ' + t.label"
                        title="Renommer" (click)="startRename(t)">
                        <app-icon name="edit" [size]="16" />
                      </button>
                      <button type="button" class="btn small icon ghost" [attr.aria-label]="'Fusionner ' + t.label + ' dans un autre métier'"
                        title="Fusionner dans un autre métier" (click)="startMerge(t)">
                        <app-icon name="layers" [size]="16" />
                      </button>
                      <button type="button" class="switch" role="switch" [attr.aria-checked]="t.active"
                        [attr.aria-label]="(t.active ? 'Masquer ' : 'Afficher ') + t.label" (click)="toggle(t)">
                        <span></span>
                      </button>
                    } @else if (!t.active) {
                      <span class="pill">Masqué</span>
                    }
                  }
                </div>
              }
            </div>
          </div>
        </section>
      }
    </div>
  `,
})
export class TradesPage {
  private readonly api = inject(AdminApi);
  private readonly auth = inject(AuthService);

  protected readonly canEdit = computed(() => this.auth.can('admin'));
  protected readonly trades = signal<TradeRow[]>([]);
  protected readonly groups = computed(() => {
    const byFamily = new Map<string, TradeRow[]>();
    for (const t of this.trades().filter((t) => !t.pending)) byFamily.set(t.family, [...(byFamily.get(t.family) ?? []), t]);
    return [...byFamily.entries()].map(([family, trades]) => ({ family, trades }));
  });
  protected readonly pending = computed(() => this.trades().filter((t) => t.pending));
  protected readonly adding = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly editingId = signal<number | null>(null);
  protected readonly merging = signal<TradeRow | null>(null);
  protected readonly merged = signal<string | null>(null);
  protected mergeInto: number | null = null;
  protected newFamily = '';
  protected newLabel = '';
  protected editLabel = '';

  constructor() {
    this.load();
  }

  protected async add(): Promise<void> {
    await this.run(async () => {
      const created = await this.api.createTrade(this.newFamily.trim(), this.newLabel.trim());
      this.trades.update((list) => [...list, created]);
      this.newLabel = '';
      this.adding.set(false);
    });
  }

  protected async toggle(t: TradeRow): Promise<void> {
    await this.run(async () => this.replace(await this.api.updateTrade(t.id, { active: !t.active })));
  }

  protected async approve(t: TradeRow): Promise<void> {
    await this.run(async () => {
      this.replace(await this.api.approveTrade(t.id));
      this.merged.set(`« ${t.label} » est validé. L’artisan qui l’a proposé est prévenu.`);
    });
  }

  protected startRename(t: TradeRow): void {
    this.editLabel = t.label;
    this.editingId.set(t.id);
  }

  protected async rename(t: TradeRow): Promise<void> {
    const label = this.editLabel.trim();
    if (!label || label === t.label) {
      this.editingId.set(null);
      return;
    }
    await this.run(async () => {
      this.replace(await this.api.updateTrade(t.id, { label }));
      this.editingId.set(null);
    });
  }

  protected startMerge(t: TradeRow): void {
    this.mergeInto = null;
    this.merged.set(null);
    this.merging.set(t);
  }

  protected async merge(from: TradeRow): Promise<void> {
    const intoId = this.mergeInto;
    if (intoId === null) return;
    await this.run(async () => {
      const into = await this.api.mergeTrade(from.id, intoId);
      this.trades.update((list) => list.filter((t) => t.id !== from.id).map((t) => (t.id === into.id ? into : t)));
      this.merging.set(null);
      this.merged.set(`« ${from.label} » est fusionné dans « ${into.label} ».`);
    });
  }

  private replace(updated: TradeRow): void {
    this.trades.update((list) => list.map((t) => (t.id === updated.id ? updated : t)));
  }

  private async load(): Promise<void> {
    await this.run(async () => this.trades.set(await this.api.trades()));
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      await action();
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }

  /** Le bouton reste visible au défilement : à l'ouverture, on remonte au formulaire, en haut de la page. */
  protected toggleForm(): void {
    this.adding.set(!this.adding());
    if (this.adding()) window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}
