import { Component, effect, inject, input, output, signal } from '@angular/core';

import { AdminApi } from '../core/admin-api';
import { AuthService, errorMessage } from '../core/auth';
import { AppAccountStatus } from '../core/models';
import { ReasonDialog } from './reason-dialog';
import { Icon } from './icon';

/**
 * Actions sur un compte depuis une fiche : note interne (tout le monde), suspension, réactivation et
 * mot de passe provisoire (modération). Prévient la fiche pour qu'elle se recharge.
 */
@Component({
  selector: 'app-account-actions',
  imports: [ReasonDialog, Icon],
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .secret-box {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
  `,
  template: `
    <div class="row">
      <button type="button" class="btn light small" (click)="mode.set('note')">
        <app-icon name="note" [size]="15" /> Ajouter une note
      </button>
      @if (auth.can('moderate') && status() !== 'DELETED') {
        <button type="button" class="btn light small" (click)="mode.set('password')">
          <app-icon name="key" [size]="15" /> Réinitialiser le mot de passe
        </button>
        <button type="button" class="btn light small" (click)="mode.set('signout')">
          <app-icon name="logout" [size]="15" /> Déconnecter partout
        </button>
        @if (status() === 'SUSPENDED') {
          <button type="button" class="btn green small" (click)="mode.set('reactivate')">
            <app-icon name="refresh" [size]="15" /> Réactiver le compte
          </button>
        } @else {
          <button type="button" class="btn light-terra small" (click)="mode.set('suspend')">
            <app-icon name="ban" [size]="15" /> Suspendre
          </button>
        }
      }
    </div>
    @if (secret(); as password) {
      <div class="notice green" role="status">
        <div class="secret-box">
          <strong>Mot de passe provisoire</strong>
          <span>
            Transmettez-le à {{ subject() }} par un canal sûr. Il ne sera plus affiché. Il servira à se connecter une fois,
            puis l’app demandera d’en choisir un nouveau.
          </span>
          <div class="row">
            <code class="secret">{{ password }}</code>
            <button type="button" class="btn small light" (click)="copy(password)">
              <app-icon name="copy" [size]="15" /> {{ copied() ? 'Copié' : 'Copier' }}
            </button>
            <span class="spacer"></span>
            <button type="button" class="btn small green" (click)="secret.set(null)">J’ai transmis le mot de passe</button>
          </div>
        </div>
      </div>
    }
    @if (info()) {
      <div class="notice green" role="status">{{ info() }}</div>
    }
    @if (error()) {
      <div class="notice terra" role="alert">{{ error() }}</div>
    }

    @switch (mode()) {
      @case ('note') {
        <app-reason-dialog title="Note interne" message="Visible seulement par l’équipe, dans l’historique du compte."
          fieldLabel="Note" confirmLabel="Enregistrer" tone="green" [busy]="busy()"
          (cancelled)="mode.set(null)" (confirmed)="run('note', $event)" />
      }
      @case ('suspend') {
        <app-reason-dialog title="Suspendre le compte"
          [message]="'Déconnexion immédiate. ' + subject() + ' ne peut plus utiliser l’app et sort des recherches et de la corbeille.'"
          confirmLabel="Suspendre" [presets]="suspendReasons" [busy]="busy()"
          (cancelled)="mode.set(null)" (confirmed)="run('suspend', $event)" />
      }
      @case ('password') {
        <div class="dialog-backdrop" (click)="mode.set(null)">
          <div class="dialog" role="dialog" aria-modal="true" aria-label="Réinitialiser le mot de passe" (click)="$event.stopPropagation()">
            <div class="dialog-header">
              <h2>Réinitialiser le mot de passe</h2>
              <button type="button" class="btn icon small ghost" aria-label="Fermer" (click)="mode.set(null)">
                <app-icon name="close" [size]="18" />
              </button>
            </div>
            <div class="dialog-body">
              <div class="notice">
                {{ subject() }} sera déconnecté de tous ses appareils et recevra un mot de passe provisoire, à changer
                à la connexion. À réserver aux personnes qui n’ont pas accès à leur e-mail.
              </div>
            </div>
            <div class="dialog-footer">
              <button type="button" class="btn light" [disabled]="busy()" (click)="mode.set(null)">Annuler</button>
              <button type="button" class="btn terra" [disabled]="busy()" (click)="resetPassword()">Réinitialiser</button>
            </div>
          </div>
        </div>
      }
      @case ('signout') {
        <div class="dialog-backdrop" (click)="mode.set(null)">
          <div class="dialog" role="dialog" aria-modal="true" aria-label="Déconnecter partout" (click)="$event.stopPropagation()">
            <div class="dialog-header">
              <h2>Déconnecter de tous les appareils</h2>
              <button type="button" class="btn icon small ghost" aria-label="Fermer" (click)="mode.set(null)">
                <app-icon name="close" [size]="18" />
              </button>
            </div>
            <div class="dialog-body">
              <div class="notice">
                {{ subject() }} devra se reconnecter sur chaque téléphone. Le compte reste actif : utile après un téléphone
                perdu ou volé, ou un compte prêté. Les connexions ouvertes se ferment dans les minutes qui suivent.
              </div>
            </div>
            <div class="dialog-footer">
              <button type="button" class="btn light" [disabled]="busy()" (click)="mode.set(null)">Annuler</button>
              <button type="button" class="btn terra" [disabled]="busy()" (click)="signOut()">Déconnecter</button>
            </div>
          </div>
        </div>
      }
      @case ('reactivate') {
        <app-reason-dialog title="Réactiver le compte" message="Le compte retrouve l’accès à l’app."
          fieldLabel="Note (facultatif)" confirmLabel="Réactiver" tone="green" [required]="false" [busy]="busy()"
          (cancelled)="mode.set(null)" (confirmed)="run('reactivate', $event)" />
      }
    }
  `,
})
export class AccountActions {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(AdminApi);

  readonly accountId = input.required<number>();
  readonly status = input.required<AppAccountStatus>();
  readonly subject = input('Ce compte');
  readonly changed = output<void>();

  protected readonly suspendReasons = [
    'Signalements répétés de clients',
    'Signalements répétés de prestataires',
    'Comportement inapproprié',
    'Fraude ou paiement contourné',
  ];
  protected readonly mode = signal<'note' | 'suspend' | 'reactivate' | 'password' | 'signout' | null>(null);
  protected readonly info = signal<string | null>(null);
  protected readonly secret = signal<string | null>(null);
  protected readonly copied = signal(false);

  constructor() {
    // La liste des clients garde le composant d'une fiche à l'autre : rien ne doit suivre sur le compte suivant
    effect(() => {
      this.accountId();
      this.mode.set(null);
      this.secret.set(null);
      this.info.set(null);
    });
  }
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected async run(action: 'note' | 'suspend' | 'reactivate', text: string): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      const id = this.accountId();
      if (action === 'note') await this.api.addNote(id, text);
      else if (action === 'suspend') await this.api.suspend(id, text);
      else await this.api.reactivate(id, text);
      this.mode.set(null);
      this.changed.emit();
    } catch (e) {
      this.error.set(errorMessage(e));
      this.mode.set(null);
    } finally {
      this.busy.set(false);
    }
  }

  protected async resetPassword(): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      const result = await this.api.resetPassword(this.accountId());
      this.copied.set(false);
      this.secret.set(result.temporaryPassword);
      this.changed.emit();
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.mode.set(null);
      this.busy.set(false);
    }
  }

  protected async signOut(): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      const { sessionsClosed } = await this.api.signOut(this.accountId());
      this.info.set(
        sessionsClosed === 0
          ? 'Aucune session ouverte : le compte n’était connecté nulle part.'
          : `${sessionsClosed} session${sessionsClosed > 1 ? 's' : ''} fermée${sessionsClosed > 1 ? 's' : ''}. Reconnexion demandée.`,
      );
      this.changed.emit();
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.mode.set(null);
      this.busy.set(false);
    }
  }

  protected async copy(text: string): Promise<void> {
    await navigator.clipboard.writeText(text).catch(() => undefined);
    this.copied.set(true);
  }
}
