import { Component, computed, DestroyRef, HostListener, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRouteSnapshot, NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';

import { AdminApi } from '../../core/admin-api';
import { AuthService } from '../../core/auth';
import { InitialsPipe } from '../../shared/format';
import { Icon } from '../../shared/icon';
import { ROLES } from '../../shared/labels';

interface NavItem {
  path: string;
  label: string;
  icon: string;
  count?: 'pending' | 'reports';
}

interface NavSection {
  title: string;
  items: NavItem[];
}

interface Crumb {
  label: string;
  link?: string;
}

const NAV: NavSection[] = [
  { title: 'Pilotage', items: [{ path: '/', label: 'Tableau de bord', icon: 'dashboard' }] },
  {
    title: 'Modération',
    items: [
      { path: '/verifications', label: 'Vérifications', icon: 'shield', count: 'pending' },
      { path: '/reports', label: 'Signalements', icon: 'flag', count: 'reports' },
    ],
  },
  {
    title: 'Comptes',
    items: [
      { path: '/providers', label: 'Prestataires', icon: 'tools' },
      { path: '/clients', label: 'Clients', icon: 'users' },
    ],
  },
  {
    title: 'Activité',
    items: [
      { path: '/requests', label: 'Demandes et missions', icon: 'file' },
      { path: '/trades', label: 'Métiers', icon: 'layers' },
    ],
  },
  { title: 'Administration', items: [{ path: '/team', label: 'Équipe', icon: 'team' }] },
];

const MINI_KEY = 'baara.aside.mini';

/**
 * Cadre du back-office, façon Metronic : menu latéral sombre (repliable sur ordinateur, tiroir sur mobile),
 * barre du haut avec fil d'Ariane, recherche d'une demande, choses à traiter et menu du membre connecté.
 */
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, InitialsPipe, Icon],
  styleUrl: './shell.scss',
  template: `
    <div class="layout" [class.mini]="mini()" [class.drawer-open]="drawer()">
      <aside class="aside" aria-label="Menu">
        <div class="aside-head">
          <a class="logo" routerLink="/" aria-label="Baara, tableau de bord">
            <span class="mark" aria-hidden="true">b</span>
            <span class="name">baara<small>Back-office</small></span>
          </a>
          <button type="button" class="aside-toggle" (click)="toggleMini()"
            [attr.aria-label]="mini() ? 'Déplier le menu' : 'Replier le menu'" [attr.aria-pressed]="mini()">
            <app-icon name="chevrons-left" [size]="16" />
          </button>
        </div>
        <nav class="aside-menu" aria-label="Menu principal">
          @for (s of nav; track s.title) {
            <div class="section">{{ s.title }}</div>
            @for (item of s.items; track item.path) {
              <a [routerLink]="item.path" routerLinkActive="on" [routerLinkActiveOptions]="{ exact: item.path === '/' }"
                [attr.title]="mini() ? item.label : null">
                <span class="ico"><app-icon [name]="item.icon" [size]="20" /></span>
                <span class="label">{{ item.label }}</span>
                @if (item.count && counts()[item.count]; as n) {
                  <span class="count" [attr.aria-label]="n + (item.count === 'pending' ? ' en attente' : ' ouverts')">{{ n }}</span>
                }
              </a>
            }
          }
        </nav>
        @if (auth.staff(); as me) {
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
          <a class="logo mobile-logo" routerLink="/" aria-label="Baara"><span class="mark" aria-hidden="true">b</span></a>

          <div class="heading">
            <div class="title">{{ title() }}</div>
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

          <span class="spacer"></span>

          <form class="quick-search" role="search" (submit)="search($event, q.value); q.value = ''">
            <app-icon name="search" [size]="17" />
            <input #q type="search" placeholder="Rechercher une demande (BA-0412)" aria-label="Rechercher une demande" />
          </form>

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
                  <a class="dropdown-link" routerLink="/team" role="menuitem" (click)="menu.set(null)">
                    <app-icon name="team" [size]="17" /> Équipe Baara
                  </a>
                  <button type="button" class="dropdown-link" role="menuitem" (click)="auth.logout()">
                    <app-icon name="logout" [size]="17" /> Se déconnecter
                  </button>
                </div>
              }
            </div>
          }
        </header>

        <main class="content">
          <router-outlet />
        </main>

        <footer class="footer">
          <span><strong>Baara</strong>&nbsp;<span class="muted">· back-office de l’équipe</span></span>
          <span class="muted">{{ year }} ©</span>
        </footer>
      </div>
    </div>
  `,
})
export class Shell implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(AdminApi);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly roles = ROLES;
  protected readonly nav = NAV;
  protected readonly year = new Date().getFullYear();

  protected readonly counts = signal({ pending: 0, reports: 0 });
  protected readonly todoTotal = computed(() => this.counts().pending + this.counts().reports);
  protected readonly mini = signal(localStorage.getItem(MINI_KEY) === '1');
  protected readonly drawer = signal(false);
  protected readonly menu = signal<'todo' | 'user' | null>(null);
  protected readonly crumbs = signal<Crumb[]>([]);
  protected readonly title = computed(() => this.crumbs().at(-1)?.label ?? '');

  ngOnInit(): void {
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
  }

  protected toggleMini(): void {
    const next = !this.mini();
    this.mini.set(next);
    localStorage.setItem(MINI_KEY, next ? '1' : '0');
  }

  protected toggleMenu(which: 'todo' | 'user', event: Event): void {
    event.stopPropagation();
    this.menu.set(this.menu() === which ? null : which);
  }

  @HostListener('document:click')
  @HostListener('document:keydown.escape')
  protected closeMenus(): void {
    this.menu.set(null);
    this.drawer.set(false);
  }

  /** Recherche rapide : ouvre la liste des demandes filtrée (référence, titre, client, prestataire). */
  protected search(event: Event, value: string): void {
    event.preventDefault();
    const q = value.trim();
    if (q) this.router.navigate(['/requests'], { queryParams: { search: q } });
  }

  private refresh(): void {
    this.crumbs.set(this.buildCrumbs());
    this.api
      .dashboard('TODAY')
      .then((d) => this.counts.set({ pending: d.todo.pendingVerifications, reports: d.todo.openReports ?? 0 }))
      .catch(() => undefined);
  }

  /** Fil d'Ariane : rubrique du menu, puis l'écran ouvert (titre de la route, sans « · Baara »). */
  private buildCrumbs(): Crumb[] {
    const path = this.router.url.split(/[?#]/)[0];
    const first = '/' + (path.split('/')[1] ?? '');
    if (first === '/') return [{ label: 'Accueil', link: '/' }, { label: 'Tableau de bord' }];

    let snap: ActivatedRouteSnapshot = this.router.routerState.snapshot.root;
    while (snap.firstChild) snap = snap.firstChild;
    const pageTitle = (typeof snap.title === 'string' ? snap.title : '').replace(/\s*·\s*Baara$/, '');

    const section = NAV.find((s) => s.items.some((i) => i.path === first));
    const item = section?.items.find((i) => i.path === first);
    const crumbs: Crumb[] = [{ label: 'Accueil', link: '/' }];
    if (section && section.title !== 'Pilotage') crumbs.push({ label: section.title });
    if (item) crumbs.push({ label: item.label, link: item.path });
    if (path !== first && pageTitle) crumbs.push({ label: pageTitle });
    return crumbs;
  }
}
