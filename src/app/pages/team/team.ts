import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { AdminApi } from '../../core/admin-api';
import { AuthService, errorMessage } from '../../core/auth';
import { Invited, StaffRole, StaffView } from '../../core/models';
import { AgoPipe, InitialsPipe } from '../../shared/format';
import { BadgePipe, ROLE_RIGHTS, ROLES } from '../../shared/labels';
import { COPY_FAILED, copyText } from '../../shared/clipboard';
import { Icon } from '../../shared/icon';
import { scrollToTop } from '../../shared/motion';
import { ToolbarActions } from '../../shared/toolbar';

/**
 * Équipe Bolodem : membres, rôles et droits. Le super admin invite (mot de passe provisoire affiché une seule fois),
 * change les rôles, suspend et réinitialise les accès.
 */
@Component({
  selector: 'app-team',
  imports: [FormsModule, AgoPipe, InitialsPipe, BadgePipe, Icon, ToolbarActions],
  template: `
    <div class="page">
      <p class="page-intro">Chaque membre se connecte avec son e-mail, son mot de passe et un code de double authentification.</p>
      <ng-template appToolbar>
        @if (isAdmin()) {
          <button type="button" class="btn green" (click)="toggleForm()">
            <app-icon name="user-plus" [size]="17" /> Inviter un membre
          </button>
        }
      </ng-template>

      @if (isAdmin()) {
        <div class="card flush">
          <div class="card-body">
          <label class="field" style="max-width: 260px"
            >Code de votre appli d’authentification
            <input
              name="totpCode"
              inputmode="numeric"
              autocomplete="one-time-code"
              maxlength="6"
              [ngModel]="totpCode()"
              (ngModelChange)="totpCode.set($event.trim())"
            />
          </label>
          <p class="small muted">
            Demandé pour inviter un membre, réinitialiser ses accès, changer son rôle ou le réactiver : ces actions donnent
            des accès. Un code ne sert qu’une fois ; suspendre n’en demande pas.
          </p>
          </div>
        </div>
      }

      @if (inviting()) {
        <form class="card flush" (ngSubmit)="invite()">
          <div class="card-header">
            <div class="card-title">
              <h2>Nouveau membre</h2>
              <span class="muted">Un mot de passe provisoire sera affiché une seule fois.</span>
            </div>
          </div>
          <div class="card-body">
            <div class="grid">
              <label class="field">Nom complet
                <input name="fullName" required maxlength="100" [(ngModel)]="fullName" />
              </label>
              <label class="field">E-mail
                <input name="email" type="email" required maxlength="160" [(ngModel)]="email" />
              </label>
              <label class="field">Rôle
                <select name="role" [(ngModel)]="role">
                  @for (r of roleList; track r) {
                    <option [value]="r">{{ roles[r] }} · {{ rights[r] }}</option>
                  }
                </select>
              </label>
            </div>
          </div>
          <div class="card-footer" style="justify-content: flex-end">
            <button class="btn light" type="button" (click)="inviting.set(false)">Annuler</button>
            <button class="btn green" type="submit" [disabled]="busy() || !fullName.trim() || !email.trim()">Inviter</button>
          </div>
        </form>
      }

      @if (secret(); as s) {
        <div class="notice green" role="status">
          <div class="row" style="align-items: flex-start">
            <app-icon name="key" [size]="22" />
            <div class="grow" style="flex: 1; display: flex; flex-direction: column; gap: 10px">
              <strong>Accès de {{ s.staff.fullName }}</strong>
              <span>
                Transmettez ce mot de passe provisoire à {{ s.staff.fullName }} par un canal sûr. Il ne sera plus affiché.
                À sa première connexion, il choisira son mot de passe et configurera sa double authentification.
              </span>
              <div class="row">
                <code class="secret">{{ s.temporaryPassword }}</code>
                <button type="button" class="btn small light" (click)="copy(s.temporaryPassword)">
                  <app-icon name="copy" [size]="15" /> {{ copyState() === 'done' ? 'Copié' : 'Copier' }}
                </button>
                <span class="spacer"></span>
                <button type="button" class="btn small green" (click)="secret.set(null)">J’ai transmis le mot de passe</button>
              </div>
              @if (copyState() === 'failed') {
                <div class="notice terra small" role="alert">{{ copyFailed }}</div>
              }
            </div>
          </div>
        </div>
      }

      @if (error()) {
        <div class="notice terra" role="alert">{{ error() }}</div>
      }

      <section class="card flush">
        <div class="card-header">
          <div class="card-title">
            <h2>Membres</h2>
            <span class="muted">{{ members().length }} membre{{ members().length > 1 ? 's' : '' }}</span>
          </div>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Membre</th>
                <th>Rôle</th>
                <th>Droits</th>
                <th>Statut</th>
                <th>Dernière connexion</th>
                @if (isAdmin()) {
                  <th class="text-end">Actions</th>
                }
              </tr>
            </thead>
            <tbody>
              @for (m of members(); track m.id) {
                @let s = m.status | badge: 'account';
                <tr>
                  <td>
                    <div class="cell-user">
                      <span class="avatar" [class.terra]="m.role === 'SUPER_ADMIN'" [class.green]="m.role === 'MODERATOR'">{{ m.fullName | initials }}</span>
                      <span>
                        <div class="cell-main">{{ m.fullName }}@if (m.id === me()?.id) { <span class="cell-sub"> (vous)</span> }</div>
                        <div class="cell-sub">{{ m.email }}</div>
                      </span>
                    </div>
                  </td>
                  <td>
                    @if (isAdmin() && m.id !== me()?.id) {
                      <select #roleMenu [attr.aria-label]="'Rôle de ' + m.fullName" [ngModel]="m.role" (ngModelChange)="changeRole(m, $event, roleMenu)">
                        @for (r of roleList; track r) {
                          <option [value]="r">{{ roles[r] }}</option>
                        }
                      </select>
                    } @else {
                      <span class="cell-main">{{ roles[m.role] }}</span>
                    }
                  </td>
                  <td class="cell-sub">{{ rights[m.role] }}</td>
                  <td>
                    <span class="pill {{ s.tone }}">{{ s.label }}</span>
                    @if (m.mustChangePassword) {
                      <div class="cell-sub">première connexion à faire</div>
                    }
                  </td>
                  <td class="cell-sub">{{ m.lastLoginAt ? (m.lastLoginAt | ago) : 'jamais' }}</td>
                  @if (isAdmin()) {
                    <td class="text-end" style="white-space: nowrap">
                      @if (m.id !== me()?.id) {
                        <button type="button" class="btn small light" (click)="reset(m)">
                          <app-icon name="key" [size]="15" /> Réinitialiser l’accès
                        </button>
                        {{ ' ' }}
                        <button type="button" class="btn small" [class.light-terra]="m.status === 'ACTIVE'" [class.light-green]="m.status !== 'ACTIVE'"
                          (click)="toggleStatus(m)">{{ m.status === 'ACTIVE' ? 'Suspendre' : 'Réactiver' }}</button>
                      }
                    </td>
                  }
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `,
})
export class TeamPage {
  private readonly api = inject(AdminApi);
  private readonly auth = inject(AuthService);

  protected readonly roles = ROLES;
  protected readonly rights = ROLE_RIGHTS;
  protected readonly roleList: StaffRole[] = ['SUPPORT', 'MODERATOR', 'SUPER_ADMIN'];
  protected readonly me = this.auth.staff;
  protected readonly isAdmin = computed(() => this.auth.can('admin'));
  protected readonly members = signal<StaffView[]>([]);
  protected readonly inviting = signal(false);
  protected readonly secret = signal<Invited | null>(null);
  /** Copie du mot de passe affiché : rien n'est annoncé « Copié » sans la confirmation du navigateur. */
  protected readonly copyState = signal<'idle' | 'done' | 'failed'>('idle');
  protected readonly copyFailed = COPY_FAILED;
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  /** Code de double authentification saisi ; effacé dès qu'une action l'a pris. */
  protected readonly totpCode = signal('');
  protected fullName = '';
  protected email = '';
  protected role: StaffRole = 'SUPPORT';

  constructor() {
    this.run(async () => this.members.set(await this.api.staff()));
  }

  /** Rend le code saisi et l'efface de l'écran : il ne sert qu'une fois. Null s'il manque. */
  private takeCode(): string | null {
    const code = this.totpCode();
    this.totpCode.set('');
    if (/^\d{6}$/.test(code)) return code;
    this.error.set('Saisissez d’abord le code à 6 chiffres de votre appli d’authentification, en haut de la page.');
    // Le champ du code est en haut de la page : on y remonte
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return null;
  }

  protected async invite(): Promise<void> {
    const code = this.takeCode();
    if (code === null) return;
    await this.run(async () => {
      const invited = await this.api.invite(this.email.trim(), this.fullName.trim(), this.role, code);
      this.members.update((list) => [...list, invited.staff]);
      this.show(invited);
      this.inviting.set(false);
      this.fullName = '';
      this.email = '';
    });
  }

  /**
   * Le menu garde le choix que l'on vient d'y faire tant que le rôle enregistré ne change pas : après un refus (code
   * manquant ou faux), il afficherait un rôle que le membre n'a pas. Il est donc remis sur le rôle enregistré.
   */
  protected async changeRole(m: StaffView, role: StaffRole, menu: HTMLSelectElement): Promise<void> {
    const totpCode = this.takeCode();
    if (totpCode !== null) {
      await this.run(async () => this.replace(await this.api.updateStaff(m.id, { role, totpCode })));
    }
    menu.value = this.members().find((member) => member.id === m.id)?.role ?? m.role;
  }

  protected async toggleStatus(m: StaffView): Promise<void> {
    if (m.status === 'ACTIVE') {
      await this.run(async () => this.replace(await this.api.updateStaff(m.id, { status: 'SUSPENDED' })));
      return;
    }
    const totpCode = this.takeCode();
    if (totpCode === null) return;
    await this.run(async () => this.replace(await this.api.updateStaff(m.id, { status: 'ACTIVE', totpCode })));
  }

  protected async reset(m: StaffView): Promise<void> {
    const code = this.takeCode();
    if (code === null) return;
    await this.run(async () => {
      const invited = await this.api.resetAccess(m.id, code);
      this.replace(invited.staff);
      this.show(invited);
    });
  }

  protected async copy(text: string): Promise<void> {
    this.copyState.set((await copyText(text)) ? 'done' : 'failed');
  }

  private show(invited: Invited): void {
    this.copyState.set('idle');
    this.secret.set(invited);
  }

  private replace(updated: StaffView): void {
    this.members.update((list) => list.map((m) => (m.id === updated.id ? updated : m)));
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      await action();
    } catch (e) {
      this.error.set(errorMessage(e));
      // Une modification refusée laisse la liste telle qu'elle est en base
      this.members.set(await this.api.staff().catch(() => this.members()));
    } finally {
      this.busy.set(false);
    }
  }

  /** Le bouton reste visible au défilement : à l'ouverture, on remonte au formulaire, en haut de la page. */
  protected toggleForm(): void {
    this.inviting.set(!this.inviting());
    if (this.inviting()) scrollToTop();
  }
}
