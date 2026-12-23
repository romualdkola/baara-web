import { Component, inject, input, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

import { AuthService } from '../../core/auth';
import { BrandSymbol, BrandWordmark } from '../../shared/brand';
import { InitialsPipe } from '../../shared/format';
import { Icon } from '../../shared/icon';
import { ROLES } from '../../shared/labels';
import { NavSection, TodoCounts } from './nav';

/**
 * Menu latéral du cadre : logo, écrans rangés par rubrique avec leurs compteurs, membre connecté. Replié en icônes
 * sur ordinateur (mini, déplié au survol), tiroir sur tablette et mobile (open).
 */
@Component({
  selector: 'app-shell-aside',
  imports: [RouterLink, RouterLinkActive, InitialsPipe, Icon, BrandSymbol, BrandWordmark],
  styleUrl: './shell-aside.scss',
  host: { '[class.mini]': 'mini()', '[class.open]': 'open()' },
  template: `
    <aside class="aside" aria-label="Menu">
      <div class="aside-head">
        <a class="logo" routerLink="/" aria-label="Bolodem, tableau de bord">
          <app-brand-symbol [height]="42" />
          <span class="name"><app-brand-wordmark [height]="19" /><small>Back-office</small></span>
        </a>
        <button type="button" class="aside-toggle" (click)="miniToggled.emit()"
          [attr.aria-label]="mini() ? 'Déplier le menu' : 'Replier le menu'" [attr.aria-pressed]="mini()">
          <app-icon name="chevrons-left" [size]="16" />
        </button>
      </div>
      <nav class="aside-menu" aria-label="Menu principal">
        @for (s of sections(); track s.title) {
          <div class="section">{{ s.title }}</div>
          @for (item of s.items; track item.path) {
            <a [routerLink]="item.path" routerLinkActive="on" [routerLinkActiveOptions]="{ exact: item.path === '/' }"
              [attr.title]="mini() ? item.label : null">
              <span class="ico"><app-icon [name]="item.icon" [size]="20" /></span>
              <span class="label">{{ item.label }}</span>
              @if (item.count && counts()[item.count]; as n) {
                <span class="count" [attr.aria-label]="n + (item.count === 'reports' ? ' ouverts' : ' en attente')">{{ n }}</span>
              }
            </a>
          }
        }
      </nav>
      @if (auth.staff(); as me) {
        <span class="motif-frise" aria-hidden="true"></span>
        <div class="aside-foot">
          <span class="avatar">{{ me.fullName | initials }}</span>
          <span class="who">
            <strong>{{ me.fullName }}</strong>
            <small>{{ roles[me.role] }}</small>
          </span>
        </div>
      }
    </aside>
  `,
})
export class ShellAside {
  protected readonly auth = inject(AuthService);

  /** Rubriques et écrans que le membre connecté peut ouvrir. */
  readonly sections = input.required<NavSection[]>();
  readonly counts = input.required<TodoCounts>();
  readonly mini = input(false);
  /** Tiroir ouvert, sur tablette et mobile. */
  readonly open = input(false);

  readonly miniToggled = output<void>();

  protected readonly roles = ROLES;
}
