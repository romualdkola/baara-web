import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { AuthService, errorMessage } from '../../core/auth';
import { ThemeMode, ThemeService } from '../../core/theme';
import { AgoPipe, InitialsPipe } from '../../shared/format';
import { Icon } from '../../shared/icon';
import { ROLE_RIGHTS, ROLES } from '../../shared/labels';

/** Mon compte : profil et droits du membre connecté, changement de mot de passe, thème de l'interface. */
@Component({
  selector: 'app-account',
  imports: [FormsModule, AgoPipe, InitialsPipe, Icon],
  styleUrl: './account.scss',
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Mon compte</h1>
          <p class="muted">Votre profil dans l’équipe, votre mot de passe et l’apparence du back-office.</p>
        </div>
      </div>

      @if (auth.staff(); as me) {
        <section class="card">
          <div class="profile">
            <span class="avatar big terra">{{ me.fullName | initials }}</span>
            <div class="grow">
              <div class="row">
                <h2>{{ me.fullName }}</h2>
                <span class="pill green-soft">{{ roles[me.role] }}</span>
              </div>
              <div class="row small muted facts">
                <span><app-icon name="message" [size]="14" /> {{ me.email }}</span>
                <span><app-icon name="clock" [size]="14" /> connecté {{ me.lastLoginAt ? (me.lastLoginAt | ago) : 'pour la première fois' }}</span>
              </div>
              <div class="stat-boxes">
                <div class="stat-box"><strong>{{ roles[me.role] }}</strong><span>{{ rights[me.role] }}</span></div>
                <div class="stat-box"><strong>Activée</strong><span>double authentification</span></div>
              </div>
            </div>
          </div>
        </section>
      }

      <div class="grid">
        <form class="card flush" (ngSubmit)="changePassword()" #form="ngForm">
          <div class="card-header">
            <div class="card-title">
              <h2>Mot de passe</h2>
              <span class="muted">12 caractères minimum</span>
            </div>
            <app-icon class="muted" name="lock" [size]="20" />
          </div>
          <div class="card-body">
            <label class="field">
              Mot de passe actuel
              <input type="password" name="current" autocomplete="current-password" required [(ngModel)]="current" />
            </label>
            <label class="field">
              Nouveau mot de passe
              <input type="password" name="next" autocomplete="new-password" minlength="12" required [(ngModel)]="next" />
            </label>
            <label class="field">
              Confirmation
              <input type="password" name="confirm" autocomplete="new-password" required [(ngModel)]="confirm" />
            </label>
            @if (next && next.length < 12) {
              <div class="small muted">Encore {{ 12 - next.length }} caractère{{ 12 - next.length > 1 ? 's' : '' }}.</div>
            }
            @if (next && confirm && next !== confirm) {
              <div class="notice">Les deux mots de passe ne correspondent pas.</div>
            }
            @if (error()) {
              <div class="notice terra" role="alert">{{ error() }}</div>
            }
            @if (done()) {
              <div class="notice green" role="status">Mot de passe changé. Il servira dès votre prochaine connexion.</div>
            }
          </div>
          <div class="card-footer" style="justify-content: flex-end">
            <button class="btn green" type="submit" [disabled]="busy() || !current || next.length < 12 || next !== confirm">
              Changer le mot de passe
            </button>
          </div>
        </form>

        <section class="card flush">
          <div class="card-header">
            <div class="card-title">
              <h2>Apparence</h2>
              <span class="muted">Enregistrée sur cet appareil</span>
            </div>
            <app-icon class="muted" name="sparkle" [size]="20" />
          </div>
          <div class="card-body">
            <div class="themes" role="radiogroup" aria-label="Thème">
              @for (t of themes; track t.value) {
                <button type="button" class="theme" role="radio" [class.on]="theme.mode() === t.value"
                  [attr.aria-checked]="theme.mode() === t.value" (click)="theme.set(t.value)">
                  <span class="preview {{ t.value }}" aria-hidden="true"><i></i><b></b><b></b></span>
                  <strong>{{ t.label }}</strong>
                  <small class="muted">{{ t.hint }}</small>
                </button>
              }
            </div>
          </div>
        </section>
      </div>
    </div>
  `,
})
export class AccountPage {
  protected readonly auth = inject(AuthService);
  protected readonly theme = inject(ThemeService);
  protected readonly roles = ROLES;
  protected readonly rights = ROLE_RIGHTS;
  protected readonly themes: { value: ThemeMode; label: string; hint: string }[] = [
    { value: 'light', label: 'Clair', hint: 'Fond sable' },
    { value: 'dark', label: 'Sombre', hint: 'Fond brun nuit' },
    { value: 'system', label: 'Système', hint: 'Suit l’appareil' },
  ];

  protected current = '';
  protected next = '';
  protected confirm = '';
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly done = signal(false);

  protected async changePassword(): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    this.done.set(false);
    try {
      await this.auth.changePassword(this.current, this.next);
      this.current = this.next = this.confirm = '';
      this.done.set(true);
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
