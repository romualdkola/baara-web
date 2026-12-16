import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { AdminApi } from '../../core/admin-api';
import { errorMessage } from '../../core/auth';
import { Audience, AudienceCounts, JournalEntry } from '../../core/models';
import { AgoPipe, DayTimePipe } from '../../shared/format';
import { Icon } from '../../shared/icon';

const AUDIENCES: { value: Audience; label: string; hint: string; icon: string; count: keyof AudienceCounts }[] = [
  { value: 'ALL', label: 'Tout le monde', hint: 'Clients et prestataires', icon: 'users', count: 'all' },
  { value: 'CLIENTS', label: 'Clients', hint: 'Comptes sans entreprise', icon: 'user', count: 'clients' },
  { value: 'PROVIDERS', label: 'Prestataires', hint: 'Membres d’une entreprise', icon: 'tools', count: 'providers' },
];

/**
 * Notification de l'équipe vers les comptes actifs : annonce, nouveauté, maintenance. Elle arrive en push sur les
 * téléphones et reste dans l'historique de notifications de l'app. Réservé au super admin, chaque envoi est au journal.
 */
@Component({
  selector: 'app-notifications',
  imports: [FormsModule, AgoPipe, DayTimePipe, Icon],
  styles: `
    .layout {
      display: grid;
      grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
      gap: 24px;
      align-items: start;
    }
    .audiences {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 12px;
    }
    .audience {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 4px;
      padding: 14px;
      border: 1px dashed var(--gray-300);
      border-radius: 10px;
      background: none;
      color: var(--ink);
      font-family: var(--body);
      text-align: left;
      cursor: pointer;
    }
    .audience:hover {
      border-color: var(--terra);
    }
    .audience.on {
      border: 1px solid var(--terra);
      background: var(--terra-light);
    }
    .audience strong {
      font-size: 13.5px;
    }
    .audience .count {
      font-family: var(--brand);
      font-weight: 800;
      font-size: 22px;
    }
    .counter {
      align-self: flex-end;
      font-size: 12px;
      color: var(--muted);
    }
    .phone {
      background: var(--gray-200);
      border-radius: 18px;
      padding: 18px 14px;
    }
    .push {
      background: var(--surface);
      border-radius: 14px;
      padding: 12px 14px;
      box-shadow: var(--shadow);
      display: flex;
      gap: 12px;
    }
    .push .logo {
      width: 34px;
      height: 34px;
      flex: none;
      border-radius: 8px;
      background: var(--terra);
      color: #fff;
      font-family: var(--brand);
      font-weight: 800;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .push strong {
      display: block;
      font-size: 13.5px;
    }
    .push p {
      margin: 2px 0 0;
      font-size: 13px;
      color: var(--ink-soft);
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
    .push .app {
      font-size: 11px;
      color: var(--muted);
      text-transform: uppercase;
      letter-spacing: 0.06em;
    }
    .sent {
      display: flex;
      flex-direction: column;
      gap: 4px;
      padding: 12px 0;
      border-bottom: 1px dashed var(--line);
    }
    .sent:last-child {
      border-bottom: 0;
    }
    .sent p {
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
      .audiences {
        grid-template-columns: 1fr;
      }
    }
  `,
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Notifications</h1>
          <p class="muted">Une annonce aux comptes actifs : en push sur leur téléphone, et dans l’historique de l’app.</p>
        </div>
      </div>

      @if (sentNotice()) {
        <div class="notice green" role="status">{{ sentNotice() }}</div>
      }
      @if (error()) {
        <div class="notice terra" role="alert">{{ error() }}</div>
      }

      <div class="layout">
        <form class="card flush" (ngSubmit)="confirming.set(true)">
          <div class="card-header">
            <div class="card-title">
              <h2>Nouvelle notification</h2>
              <span class="muted">Courte et utile : elle s’affiche sur l’écran verrouillé</span>
            </div>
          </div>
          <div class="card-body">
            <div class="field">
              Destinataires
              <div class="audiences" role="radiogroup" aria-label="Destinataires">
                @for (a of audiences; track a.value) {
                  <button type="button" class="audience" role="radio" [class.on]="audience() === a.value"
                    [attr.aria-checked]="audience() === a.value" (click)="audience.set(a.value)">
                    <app-icon [name]="a.icon" [size]="18" />
                    <span class="count">{{ counts() ? counts()![a.count] : '…' }}</span>
                    <strong>{{ a.label }}</strong>
                    <small class="muted">{{ a.hint }}</small>
                  </button>
                }
              </div>
            </div>
            <label class="field">
              Titre
              <input name="title" required maxlength="160" [(ngModel)]="title" placeholder="Nouveau : payez par Wave" />
              <span class="counter">{{ title.length }}/160</span>
            </label>
            <label class="field">
              Message
              <textarea name="body" required maxlength="500" rows="4" [(ngModel)]="body"
                placeholder="Dès aujourd’hui, réglez vos missions par Wave directement dans l’app."></textarea>
              <span class="counter">{{ body.length }}/500</span>
            </label>
          </div>
          <div class="card-footer" style="justify-content: flex-end">
            <button class="btn green" type="submit" [disabled]="!ready()">
              <app-icon name="bell" [size]="16" /> Envoyer à {{ recipients() ?? '…' }} compte{{ (recipients() ?? 0) > 1 ? 's' : '' }}
            </button>
          </div>
        </form>

        <div style="display: flex; flex-direction: column; gap: 24px">
          <section class="card flush">
            <div class="card-header"><div class="card-title"><h3>Aperçu</h3><span class="muted">Sur le téléphone</span></div></div>
            <div class="card-body">
              <div class="phone">
                <div class="push">
                  <span class="logo">b</span>
                  <span>
                    <span class="app">Baara · maintenant</span>
                    <strong>{{ title.trim() || 'Titre de la notification' }}</strong>
                    <p>{{ body.trim() || 'Le message apparaît ici.' }}</p>
                  </span>
                </div>
              </div>
            </div>
          </section>

          <section class="card flush">
            <div class="card-header"><div class="card-title"><h3>Déjà envoyées</h3><span class="muted">Les 20 dernières</span></div></div>
            <div class="card-body">
              @for (h of history(); track h.id) {
                <div class="sent">
                  <p>{{ h.note }}</p>
                  <span class="small muted">{{ h.staffName || 'Équipe' }} · {{ h.createdAt | dayTime }} ({{ h.createdAt | ago }})</span>
                </div>
              } @empty {
                <p class="muted" style="margin: 0">Aucune notification envoyée pour l’instant.</p>
              }
            </div>
          </section>
        </div>
      </div>

      @if (confirming()) {
        <div class="dialog-backdrop" (click)="confirming.set(false)">
          <div class="dialog" role="dialog" aria-modal="true" aria-label="Confirmer l’envoi" (click)="$event.stopPropagation()">
            <div class="dialog-header">
              <h2>Envoyer à {{ recipients() }} compte{{ (recipients() ?? 0) > 1 ? 's' : '' }} ?</h2>
              <button type="button" class="btn icon small ghost" aria-label="Fermer" (click)="confirming.set(false)">
                <app-icon name="close" [size]="18" />
              </button>
            </div>
            <div class="dialog-body">
              <div class="notice">
                « {{ title.trim() }} » part tout de suite vers {{ audienceLabel() }}. Une notification envoyée ne peut pas être
                retirée des téléphones.
              </div>
            </div>
            <div class="dialog-footer">
              <button type="button" class="btn light" [disabled]="busy()" (click)="confirming.set(false)">Annuler</button>
              <button type="button" class="btn green" [disabled]="busy()" (click)="send()">Envoyer</button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class NotificationsPage {
  private readonly api = inject(AdminApi);

  protected readonly audiences = AUDIENCES;
  protected readonly audience = signal<Audience>('ALL');
  protected readonly counts = signal<AudienceCounts | null>(null);
  protected readonly history = signal<JournalEntry[]>([]);
  protected readonly confirming = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly sentNotice = signal<string | null>(null);
  protected readonly recipients = computed(() => {
    const counts = this.counts();
    return counts ? counts[AUDIENCES.find((a) => a.value === this.audience())!.count] : null;
  });
  protected readonly audienceLabel = computed(() => {
    const a = this.audience();
    return a === 'ALL' ? 'tous les comptes actifs' : a === 'CLIENTS' ? 'les clients actifs' : 'les prestataires actifs';
  });

  protected title = '';
  protected body = '';

  constructor() {
    this.refresh();
  }

  protected ready(): boolean {
    return !this.busy() && !!this.title.trim() && !!this.body.trim() && (this.recipients() ?? 0) > 0;
  }

  protected async send(): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      const result = await this.api.broadcast(this.audience(), this.title.trim(), this.body.trim());
      this.sentNotice.set(
        `Notification envoyée à ${result.recipients} compte${result.recipients > 1 ? 's' : ''}. ` +
          'Elle arrive en push sur les téléphones enregistrés et dans l’historique de l’app.',
      );
      this.title = '';
      this.body = '';
      this.refresh();
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.confirming.set(false);
      this.busy.set(false);
    }
  }

  private refresh(): void {
    this.api.audience().then(
      (c) => this.counts.set(c),
      (e) => this.error.set(errorMessage(e)),
    );
    this.api.journal({ targetType: 'BROADCAST', limit: 20 }).then(
      (h) => this.history.set(h),
      () => undefined,
    );
  }
}
