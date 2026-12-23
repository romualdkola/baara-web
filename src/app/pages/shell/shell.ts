import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, DestroyRef, HostListener, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRouteSnapshot, NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';

import { AdminApi } from '../../core/admin-api';
import { AuthService } from '../../core/auth';
import { IdleWatch } from '../../core/idle';
import { LiveService } from '../../core/live';
import { BrandSymbol, BrandWordmark } from '../../shared/brand';
import { InitialsPipe } from '../../shared/format';
import { Icon } from '../../shared/icon';
import { ROLES } from '../../shared/labels';
import { ToolbarService } from '../../shared/toolbar';
import { ThemeMode, ThemeService } from '../../core/theme';
import { CommandPalette } from './command-palette';
import { NAV } from './nav';

interface Crumb {
  label: string;
  link?: string;
}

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
  imports: [NgTemplateOutlet, RouterOutlet, RouterLink, RouterLinkActive, InitialsPipe, Icon, CommandPalette, BrandSymbol, BrandWordmark],
  styleUrl: './shell.scss',
  template: `
    <button type="button" class="skip-link" (click)="content.focus()">Aller au contenu</button>
    <div class="layout" [class.mini]="mini()" [class.drawer-open]="drawer()">
      <aside class="aside" aria-label="Menu">
        <div class="aside-head">
          <a class="logo" routerLink="/" aria-label="Bolodem, tableau de bord">
            <app-brand-symbol [height]="42" />
            <span class="name"><app-brand-wordmark [height]="19" /><small>Back-office</small></span>
          </a>
          <button type="button" class="aside-toggle" (click)="toggleMini()"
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

          <div class="drop">
            <button type="button" class="btn icon ghost bell" aria-label="Choses à traiter" [attr.aria-expanded]="menu() === 'todo'"
              (click)="toggleMenu('todo', $event)">
              <app-icon name="bell" [size]="20" />
              @if (todoTotal()) {
                <span class="dot" aria-hidden="true"></span>
              }
            </button>
            @if (menu() === 'todo') {
              <div class="dropdown todo-menu" role="menu">
                <div class="dropdown-head">
                  <strong>À traiter</strong>
                  <span class="pill terra-soft">{{ todoTotal() }}</span>
                </div>
                <a class="dropdown-item" routerLink="/verifications" role="menuitem" (click)="menu.set(null)">
                  <span class="avatar"><app-icon name="shield" [size]="18" /></span>
                  <span class="grow"><strong>{{ counts().pending }} dossier{{ counts().pending > 1 ? 's' : '' }} à vérifier</strong>
                    <small class="muted">Réponse attendue sous 48 h</small></span>
                </a>
                <a class="dropdown-item" routerLink="/reports" role="menuitem" (click)="menu.set(null)">
                  <span class="avatar terra"><app-icon name="flag" [size]="18" /></span>
                  <span class="grow"><strong>{{ counts().reports }} signalement{{ counts().reports > 1 ? 's' : '' }} ouvert{{ counts().reports > 1 ? 's' : '' }}</strong>
                    <small class="muted">Les plus anciens en premier</small></span>
                </a>
                <a class="dropdown-item" routerLink="/support" role="menuitem" (click)="menu.set(null)">
                  <span class="avatar green"><app-icon name="help" [size]="18" /></span>
                  <span class="grow"><strong>{{ counts().support }} demande{{ counts().support > 1 ? 's' : '' }} d’aide à répondre</strong>
                    <small class="muted">L’utilisateur est prévenu de chaque réponse</small></span>
                </a>
                <a class="dropdown-item" routerLink="/payments" role="menuitem" (click)="menu.set(null)">
                  <span class="avatar green"><app-icon name="wallet" [size]="18" /></span>
                  <span class="grow"><strong>{{ counts().payments }} paiement{{ counts().payments > 1 ? 's' : '' }} à vérifier</strong>
                    <small class="muted">L’artisan attend l’activation de son plan</small></span>
                </a>
              </div>
            }
          </div>

          @if (auth.staff(); as me) {
            <div class="drop">
              <button type="button" class="user-btn" [attr.aria-expanded]="menu() === 'user'" aria-label="Mon compte"
                (click)="toggleMenu('user', $event)">
                <span class="avatar">{{ me.fullName | initials }}</span>
              </button>
              @if (menu() === 'user') {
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
                  <a class="dropdown-link" routerLink="/account" role="menuitem" (click)="menu.set(null)">
                    <app-icon name="user" [size]="17" /> Mon compte
                  </a>
                  <a class="dropdown-link" routerLink="/team" role="menuitem" (click)="menu.set(null)">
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
  protected readonly auth = inject(AuthService);
  private readonly api = inject(AdminApi);
  protected readonly live = inject(LiveService);
  private readonly idle = inject(IdleWatch);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly roles = ROLES;
  protected readonly toolbar = inject(ToolbarService);
  /** Rubriques et écrans que le membre connecté peut ouvrir. */
  protected readonly sections = computed(() =>
    NAV.map((s) => ({
      ...s,
      items: s.items.filter((i) => i.menu !== false && (!i.right || this.auth.can(i.right))),
    })).filter((s) => s.items.length),
  );
  protected readonly year = new Date().getFullYear();

  protected readonly counts = signal({ pending: 0, reports: 0, support: 0, payments: 0 });
  protected readonly todoTotal = computed(() => Object.values(this.counts()).reduce((sum, n) => sum + n, 0));
  protected readonly mini = signal(localStorage.getItem(MINI_KEY) === '1');
  protected readonly drawer = signal(false);
  protected readonly palette = signal(false);
  protected readonly theme = inject(ThemeService);
  protected readonly themes: { value: ThemeMode; label: string }[] = [
    { value: 'light', label: 'Clair' },
    { value: 'dark', label: 'Sombre' },
    { value: 'system', label: 'Système' },
  ];
  protected readonly shortcut = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K';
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
  @HostListener('document:keydown', ['$event'])
  protected shortcutKey(event: KeyboardEvent): void {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      // Une fenêtre modale rend le reste de la page inerte : la palette s'ouvrirait dessous, sans pouvoir être utilisée
      if (document.querySelector('dialog[open]')) return;
      if (this.palette()) this.palette.set(false);
      else this.openPalette();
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

  @HostListener('document:click')
  @HostListener('document:keydown.escape')
  protected closeMenus(): void {
    this.menu.set(null);
    this.drawer.set(false);
  }

  private refresh(): void {
    const first = this.firstSegment();
    this.section.set(NAV.find((s) => s.items.some((i) => i.path === first))?.title ?? null);
    this.crumbs.set(this.buildCrumbs());
    this.refreshCounts();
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
      .catch(() => undefined);
  }

  private firstSegment(): string {
    return '/' + (this.router.url.split(/[?#]/)[0].split('/')[1] ?? '');
  }

  /** Fil d'Ariane : rubrique du menu, puis l'écran ouvert (titre de la route, sans « · Bolodem »). */
  private buildCrumbs(): Crumb[] {
    const path = this.router.url.split(/[?#]/)[0];
    const first = this.firstSegment();
    if (first === '/') return [{ label: 'Accueil', link: '/' }, { label: 'Tableau de bord' }];

    let snap: ActivatedRouteSnapshot = this.router.routerState.snapshot.root;
    while (snap.firstChild) snap = snap.firstChild;
    const pageTitle = (typeof snap.title === 'string' ? snap.title : '').replace(/\s*·\s*Bolodem$/, '');

    const section = NAV.find((s) => s.items.some((i) => i.path === first));
    const item = section?.items.find((i) => i.path === first);
    const crumbs: Crumb[] = [{ label: 'Accueil', link: '/' }];
    if (section && section.title !== 'Pilotage') crumbs.push({ label: section.title });
    if (item) crumbs.push({ label: item.label, link: item.path });
    if (path !== first && pageTitle) crumbs.push({ label: pageTitle });
    return crumbs;
  }
}
