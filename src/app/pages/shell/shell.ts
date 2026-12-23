import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRouteSnapshot, NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';

import { AdminApi } from '../../core/admin-api';
import { AuthService } from '../../core/auth';
import { IdleWatch } from '../../core/idle';
import { LiveService } from '../../core/live';
import { BrandSymbol } from '../../shared/brand';
import { Icon } from '../../shared/icon';
import { ToolbarService } from '../../shared/toolbar';
import { CommandPalette } from './command-palette';
import { buildCrumbs, Crumb, sectionOf } from './crumbs';
import { NAV, TodoCounts } from './nav';
import { ShellAside } from './shell-aside';
import { TodoMenu } from './todo-menu';
import { UserMenu } from './user-menu';

const MINI_KEY = 'baara.aside.mini';
/** Les compteurs de la cloche et du menu se rafraîchissent chaque minute, onglet visible seulement. */
const REFRESH_MS = 60_000;

/**
 * Cadre du back-office, façon Metronic 8 : menu latéral sombre (repliable sur ordinateur, tiroir sur mobile),
 * barre du haut avec les rubriques, l'accès rapide, les choses à traiter et le menu du membre connecté, puis
 * barre d'outils avec le titre, le fil d'Ariane et les actions de la page.
 */
@Component({
  selector: 'app-shell',
  imports: [NgTemplateOutlet, RouterOutlet, RouterLink, RouterLinkActive, Icon, CommandPalette, BrandSymbol, ShellAside, TodoMenu, UserMenu],
  styleUrl: './shell.scss',
  host: {
    '(document:keydown)': 'shortcutKey($event)',
    '(document:click)': 'closeMenus()',
    '(document:keydown.escape)': 'closeMenus()',
  },
  template: `
    <button type="button" class="skip-link" (click)="content.focus()">Aller au contenu</button>
    <div class="layout" [class.mini]="mini()" [class.drawer-open]="drawer()">
      <app-shell-aside [sections]="sections()" [counts]="counts()" [mini]="mini()" [open]="drawer()" (miniToggled)="toggleMini()" />
      <div class="overlay" (click)="drawer.set(false)" aria-hidden="true"></div>

      <div class="wrapper">
        <header class="header">
          <button type="button" class="btn icon ghost burger" aria-label="Ouvrir le menu" (click)="drawer.set(true); $event.stopPropagation()">
            <app-icon name="menu" [size]="22" />
          </button>
          <a class="logo mobile-logo" routerLink="/" aria-label="Bolodem"><app-brand-symbol [height]="36" /></a>

          <nav class="top-nav" aria-label="Rubriques">
            @for (s of sections(); track s.title) {
              @if (s.items.length === 1) {
                <a class="top-link" [class.on]="section() === s.title" [routerLink]="s.items[0].path">{{ s.items[0].label }}</a>
              } @else {
                <div class="drop">
                  <button type="button" class="top-link" [class.on]="section() === s.title" [attr.aria-expanded]="menu() === s.title"
                    (click)="toggleMenu(s.title, $event)">
                    {{ s.title }} <app-icon name="chevron-down" [size]="14" />
                  </button>
                  @if (menu() === s.title) {
                    <div class="dropdown nav-menu">
                      @for (item of s.items; track item.path) {
                        <a class="dropdown-link" [routerLink]="item.path" routerLinkActive="on" (click)="menu.set(null)">
                          <app-icon [name]="item.icon" [size]="17" /> {{ item.label }}
                        </a>
                      }
                    </div>
                  }
                </div>
              }
            }
          </nav>

          <span class="spacer"></span>

          <span class="live" [class.on]="live.connected()" role="status"
            [title]="live.connected() ? 'Les changements de l’app s’affichent tout de suite' : 'Temps réel coupé : seuls les compteurs s’actualisent, chaque minute'">
            <span class="live-dot" aria-hidden="true"></span>{{ live.connected() ? 'En direct' : 'Hors direct' }}
          </span>
          <button type="button" class="quick-search" aria-label="Accès rapide (Ctrl+K)" aria-keyshortcuts="Control+K Meta+K"
            (click)="openPalette($event)">
            <app-icon name="search" [size]="17" />
            <span class="qs-text">Rechercher…</span>
            <kbd>{{ shortcut }}</kbd>
          </button>

          <app-todo-menu [counts]="counts()" [open]="menu() === 'todo'" (toggled)="toggleMenu('todo', $event)" (closed)="menu.set(null)" />

          <app-user-menu [open]="menu() === 'user'" (toggled)="toggleMenu('user', $event)" (closed)="menu.set(null)" />
        </header>

        <div class="toolbar">
          <div class="heading">
            <h1 class="title">{{ title() }}</h1>
            <ol class="crumbs" aria-label="Fil d’Ariane">
              @for (c of crumbs(); track $index; let last = $last) {
                <li>
                  @if (c.link && !last) {
                    <a [routerLink]="c.link">{{ c.label }}</a>
                  } @else {
                    <span [attr.aria-current]="last ? 'page' : null">{{ c.label }}</span>
                  }
                </li>
              }
            </ol>
          </div>
          <div class="toolbar-actions"><ng-container [ngTemplateOutlet]="toolbar.actions()" /></div>
        </div>

        <main #content class="content" tabindex="-1">
          <router-outlet />
        </main>

        <span class="motif-frise" aria-hidden="true"></span>
        <footer class="footer">
          <span><strong>Bolodem</strong>&nbsp;<span class="muted">· back-office de l’équipe</span></span>
          <span class="muted">{{ year }} ©</span>
        </footer>
      </div>
    </div>
    @if (palette()) {
      <app-command-palette (closed)="palette.set(false)" />
    }
  `,
})
export class Shell implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly api = inject(AdminApi);
  protected readonly live = inject(LiveService);
  private readonly idle = inject(IdleWatch);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly toolbar = inject(ToolbarService);
  /** Rubriques et écrans que le membre connecté peut ouvrir. */
  protected readonly sections = computed(() =>
    NAV.map((s) => ({
      ...s,
      items: s.items.filter((i) => i.menu !== false && (!i.right || this.auth.can(i.right))),
    })).filter((s) => s.items.length),
  );
  protected readonly year = new Date().getFullYear();

  protected readonly counts = signal<TodoCounts>({ pending: 0, reports: 0, support: 0, payments: 0 });
  protected readonly mini = signal(localStorage.getItem(MINI_KEY) === '1');
  protected readonly drawer = signal(false);
  protected readonly palette = signal(false);
  protected readonly shortcut = /Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘K' : 'Ctrl K';
  protected readonly menu = signal<string | null>(null);
  protected readonly crumbs = signal<Crumb[]>([]);
  /** Rubrique de l'écran ouvert, surlignée dans la barre du haut. */
  protected readonly section = signal<string | null>(null);
  protected readonly title = computed(() => this.crumbs().at(-1)?.label ?? '');

  constructor() {
    this.live.on(['requests', 'verifications', 'reports', 'support', 'payments'], () => this.refreshCounts());
  }

  ngOnInit(): void {
    this.live.start().catch(() => undefined); // sans temps réel, les compteurs restent relus chaque minute
    this.idle.start(() => void this.auth.logout());
    this.refresh();
    // Les compteurs (dossiers à vérifier, signalements ouverts) suivent les décisions prises d'un écran à l'autre
    this.router.events
      .pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => {
        this.drawer.set(false);
        this.menu.set(null);
        this.refresh();
      });
    // … et les actions prises sans changer d'écran (répondre à une demande d'aide, clore un signalement)
    this.api.changed.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.refreshCounts());
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') this.refreshCounts();
    }, REFRESH_MS);
    const onVisible = () => document.visibilityState === 'visible' && this.refreshCounts();
    document.addEventListener('visibilitychange', onVisible);
    this.destroyRef.onDestroy(() => {
      this.live.stop();
      this.idle.stop();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    });
  }

  protected openPalette(event?: Event): void {
    event?.stopPropagation();
    this.menu.set(null);
    this.drawer.set(false);
    this.palette.set(true);
  }

  /** ⌘K (Mac) ou Ctrl+K ouvre ou ferme la palette, où que soit le focus. */
  protected shortcutKey(event: KeyboardEvent): void {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      if (this.palette()) this.palette.set(false);
      // Une autre fenêtre modale garde le focus : la palette attend qu'elle soit fermée
      else if (!document.querySelector('dialog[open]')) this.openPalette();
    }
  }

  protected toggleMini(): void {
    const next = !this.mini();
    this.mini.set(next);
    localStorage.setItem(MINI_KEY, next ? '1' : '0');
  }

  protected toggleMenu(which: string, event: Event): void {
    event.stopPropagation();
    this.menu.set(this.menu() === which ? null : which);
  }

  /** Un clic ailleurs ou la touche Échap referment les menus et le tiroir. */
  protected closeMenus(): void {
    this.menu.set(null);
    this.drawer.set(false);
  }

  private refresh(): void {
    this.section.set(sectionOf(this.router.url));
    this.crumbs.set(buildCrumbs(this.router.url, this.routeTitle()));
    this.refreshCounts();
  }

  /** Titre de l'écran ouvert, tel que la route le déclare. */
  private routeTitle(): string {
    let snap: ActivatedRouteSnapshot = this.router.routerState.snapshot.root;
    while (snap.firstChild) snap = snap.firstChild;
    return typeof snap.title === 'string' ? snap.title : '';
  }

  private refreshCounts(): void {
    this.api
      .dashboard('TODAY')
      .then((d) =>
        this.counts.set({
          pending: d.todo.pendingVerifications,
          reports: d.todo.openReports ?? 0,
          support: d.todo.waitingTickets ?? 0,
          payments: d.todo.declaredPayments ?? 0,
        }),
      )
      // Lecture de fond : en cas d'échec les compteurs gardent leur valeur, et la relecture suivante arrive dans la minute
      .catch(() => undefined);
  }
}
