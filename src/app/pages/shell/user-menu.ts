import { Component, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth';
import { ThemeMode, ThemeService } from '../../core/theme';
import { InitialsPipe } from '../../shared/format';
import { Icon } from '../../shared/icon';
import { ROLES } from '../../shared/labels';

/**
 * Menu du membre connecté, dans la barre du haut : son compte, l'équipe, le thème, la déconnexion. Le cadre décide
 * quel menu est ouvert : un seul à la fois.
 */
@Component({
  selector: 'app-user-menu',
  imports: [RouterLink, InitialsPipe, Icon],
  styleUrl: './user-menu.scss',
  template: `
    @if (auth.staff(); as me) {
      <div class="drop">
        <button type="button" class="user-btn" [attr.aria-expanded]="open()" aria-label="Mon compte"
          (click)="toggled.emit($event)">
          <span class="avatar">{{ me.fullName | initials }}</span>
        </button>
        @if (open()) {
          <div class="dropdown user-menu" role="menu">
            <div class="dropdown-user">
              <span class="avatar big-ish">{{ me.fullName | initials }}</span>
              <span class="grow">
                <strong>{{ me.fullName }}</strong>
                <small class="muted">{{ me.email }}</small>
                <span class="pill green-soft">{{ roles[me.role] }}</span>
              </span>
            </div>
            <hr class="separator" />
            <a class="dropdown-link" routerLink="/account" role="menuitem" (click)="closed.emit()">
              <app-icon name="user" [size]="17" /> Mon compte
            </a>
            <a class="dropdown-link" routerLink="/team" role="menuitem" (click)="closed.emit()">
              <app-icon name="team" [size]="17" /> Équipe Bolodem
            </a>
            <!-- Un clic dans la rangée, bouton ou non, ne ferme pas le menu ; au clavier, les boutons suffisent -->
            <!-- eslint-disable-next-line @angular-eslint/template/click-events-have-key-events -->
            <div class="theme-row" role="group" aria-label="Thème" (click)="$event.stopPropagation()">
              <span class="small muted">Thème</span>
              <div class="tabs">
                @for (t of themes; track t.value) {
                  <button type="button" class="tab" [class.on]="theme.mode() === t.value" [attr.aria-pressed]="theme.mode() === t.value"
                    (click)="theme.set(t.value)">{{ t.label }}</button>
                }
              </div>
            </div>
            <hr class="separator" />
            <button type="button" class="dropdown-link" role="menuitem" (click)="auth.logout()">
              <app-icon name="logout" [size]="17" /> Se déconnecter
            </button>
          </div>
        }
      </div>
    }
  `,
})
export class UserMenu {
  protected readonly auth = inject(AuthService);
  protected readonly theme = inject(ThemeService);

  readonly open = input(false);

  /** Clic sur l'avatar ; l'événement est transmis pour que le cadre l'empêche de refermer le menu aussitôt. */
  readonly toggled = output<Event>();
  /** Un lien du menu a été suivi. */
  readonly closed = output<void>();

  protected readonly roles = ROLES;
  protected readonly themes: { value: ThemeMode; label: string }[] = [
    { value: 'light', label: 'Clair' },
    { value: 'dark', label: 'Sombre' },
    { value: 'system', label: 'Système' },
  ];
}
