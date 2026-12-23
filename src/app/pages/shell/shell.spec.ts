import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, RouterOutlet } from '@angular/router';
import { Subject } from 'rxjs';
import { vi } from 'vitest';

import { AdminApi } from '../../core/admin-api';
import { AuthService, Right } from '../../core/auth';
import { IdleWatch } from '../../core/idle';
import { LiveService } from '../../core/live';
import { StaffRole, StaffView } from '../../core/models';
import { ThemeService } from '../../core/theme';
import { Shell } from './shell';

@Component({ template: '<p id="screen">écran</p>' })
class Screen {}

@Component({ imports: [RouterOutlet], template: '<router-outlet />' })
class App {}

const RIGHTS: Record<StaffRole, Right[]> = {
  SUPPORT: ['read'],
  MODERATOR: ['read', 'moderate'],
  SUPER_ADMIN: ['read', 'moderate', 'admin'],
};

describe('Cadre du back-office', () => {
  const theme = { mode: signal('light'), set: vi.fn((mode: string) => theme.mode.set(mode)) };
  const logout = vi.fn();
  const dashboard = vi.fn();

  beforeEach(() => {
    // jsdom ne fournit pas showModal() (la palette s'ouvre en fenêtre modale)
    HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    localStorage.clear();
    theme.mode.set('light');
    theme.set.mockClear();
    logout.mockClear();
    dashboard.mockReset().mockResolvedValue({ todo: { pendingVerifications: 2, openReports: 1, waitingTickets: 0, declaredPayments: 3 } });
  });

  async function setup({ role = 'SUPER_ADMIN' as StaffRole, url = '/providers' } = {}) {
    const me: StaffView = { id: 1, email: 'awa@baara.test', fullName: 'Awa Test', role, status: 'ACTIVE', mustChangePassword: false, lastLoginAt: null };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          {
            path: '',
            component: Shell,
            children: [
              { path: '', pathMatch: 'full', title: 'Tableau de bord · Bolodem', component: Screen },
              { path: 'providers', title: 'Prestataires · Bolodem', component: Screen },
              { path: 'providers/:id', title: 'Prestataire · Bolodem', component: Screen },
              { path: 'reports', title: 'Signalements · Bolodem', component: Screen },
            ],
          },
        ]),
        { provide: AuthService, useValue: { staff: signal(me), can: (right: Right) => RIGHTS[role].includes(right), logout } },
        { provide: AdminApi, useValue: { dashboard, changed: new Subject<void>() } },
        { provide: LiveService, useValue: { connected: signal(false), on: vi.fn(), start: () => Promise.resolve(), stop: vi.fn() } },
        { provide: IdleWatch, useValue: { start: vi.fn(), stop: vi.fn() } },
        { provide: ThemeService, useValue: theme },
      ],
    });
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    await router.navigateByUrl(url);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    const settle = () => fixture.whenStable();
    const all = (selector: string) => [...page.querySelectorAll<HTMLElement>(selector)];
    const text = (selector: string) => all(selector).map((e) => e.textContent.replace(/\s+/g, ' ').trim());
    const click = async (selector: string) => {
      page.querySelector<HTMLElement>(selector)!.click();
      await settle();
    };
    return { page, router, settle, all, text, click };
  }

  describe('menu latéral', () => {
    it('range les écrans par rubrique', async () => {
      const { text } = await setup();

      expect(text('.aside-menu .section')).toEqual(['Pilotage', 'Modération', 'Comptes', 'Activité', 'Administration']);
      expect(text('.aside-menu a .label')).toContain('Prestataires');
    });

    it('ne montre que les écrans permis par le rôle, et jamais « Mon compte »', async () => {
      const { text } = await setup({ role: 'SUPPORT' });

      const labels = text('.aside-menu a .label');
      expect(labels).not.toContain('Journal');
      expect(labels).not.toContain('Notifications');
      expect(labels).not.toContain('Mon compte');
      expect(labels).toContain('Équipe');
    });

    it('affiche les compteurs des tâches à traiter, sans pastille à zéro', async () => {
      const { page, text } = await setup();

      expect(text('.aside-menu .count')).toEqual(['2', '1', '3']);
      expect(page.querySelector('.aside-menu .count')!.getAttribute('aria-label')).toBe('2 en attente');
    });

    it('surligne l’écran ouvert', async () => {
      const { text } = await setup({ url: '/providers/12' });

      expect(text('.aside-menu a.on .label')).toEqual(['Prestataires']);
    });

    it('se replie et s’en souvient', async () => {
      const { page, click } = await setup();
      expect(page.querySelector('.layout')!.classList.contains('mini')).toBe(false);

      await click('.aside-toggle');

      expect(page.querySelector('.layout')!.classList.contains('mini')).toBe(true);
      expect(page.querySelector('.aside-toggle')!.getAttribute('aria-label')).toBe('Déplier le menu');
      expect(localStorage.getItem('baara.aside.mini')).toBe('1');
    });

    it('présente le membre connecté et son rôle', async () => {
      const { text } = await setup({ role: 'MODERATOR' });

      expect(text('.aside-foot .avatar')).toEqual(['AT']);
      expect(text('.aside-foot .who strong')).toEqual(['Awa Test']);
      expect(text('.aside-foot .who small')[0]).not.toBe('');
    });
  });

  describe('tiroir du menu, sur tablette et mobile', () => {
    it('s’ouvre par le bouton du menu et se referme en touchant le fond', async () => {
      const { page, click } = await setup();
      const aside = page.querySelector('app-shell-aside')!;
      expect(aside.classList.contains('open')).toBe(false);

      await click('.burger');
      expect(aside.classList.contains('open')).toBe(true);
      expect(page.querySelector('.layout')!.classList.contains('drawer-open')).toBe(true);

      await click('.overlay');
      expect(aside.classList.contains('open')).toBe(false);
      expect(page.querySelector('.layout')!.classList.contains('drawer-open')).toBe(false);
    });

    it('se referme quand on change d’écran', async () => {
      const { page, click, router, settle } = await setup();
      await click('.burger');

      await router.navigateByUrl('/reports');
      await settle();

      expect(page.querySelector('app-shell-aside')!.classList.contains('open')).toBe(false);
    });
  });

  describe('raccourci de la palette d’accès rapide', () => {
    const shortcut = (key: 'ctrlKey' | 'metaKey') => new KeyboardEvent('keydown', { key: 'k', [key]: true, cancelable: true });

    it('l’ouvre avec Ctrl+K ou ⌘K, sans laisser le navigateur prendre le raccourci', async () => {
      const { page, settle } = await setup();
      const ctrl = shortcut('ctrlKey');

      document.dispatchEvent(ctrl);
      await settle();

      expect(page.querySelector('dialog.palette')).not.toBeNull();
      expect(ctrl.defaultPrevented).toBe(true);
    });

    it('la referme avec le même raccourci', async () => {
      const { page, settle } = await setup();
      document.dispatchEvent(shortcut('metaKey'));
      await settle();
      expect(page.querySelector('dialog.palette')).not.toBeNull();

      document.dispatchEvent(shortcut('metaKey'));
      await settle();

      expect(page.querySelector('dialog.palette')).toBeNull();
    });

    it('ne l’ouvre pas sous une autre fenêtre modale', async () => {
      const { page, settle } = await setup();
      const other = document.createElement('dialog');
      other.setAttribute('open', '');
      document.body.appendChild(other);

      document.dispatchEvent(shortcut('ctrlKey'));
      await settle();
      other.remove();

      expect(page.querySelector('dialog.palette')).toBeNull();
    });

    it('referme les menus en s’ouvrant', async () => {
      const { page, click, settle } = await setup();
      await click('.bell');

      document.dispatchEvent(shortcut('ctrlKey'));
      await settle();

      expect(page.querySelector('.todo-menu')).toBeNull();
      expect(page.querySelector('dialog.palette')).not.toBeNull();
    });
  });

  describe('barre d’outils', () => {
    it('affiche le titre de l’écran et son fil d’Ariane', async () => {
      const { text } = await setup({ url: '/providers/12' });

      expect(text('h1.title')).toEqual(['Prestataire']);
      expect(text('.crumbs li')).toEqual(['Accueil', 'Comptes', 'Prestataires', 'Prestataire']);
    });

    it('suit la navigation', async () => {
      const { router, settle, text } = await setup();

      await router.navigateByUrl('/reports');
      await settle();

      expect(text('h1.title')).toEqual(['Signalements']);
      expect(text('.aside-menu a.on .label')).toEqual(['Signalements']);
    });

    it('affiche l’écran dans le contenu', async () => {
      const { page } = await setup();

      expect(page.querySelector('main #screen')).not.toBeNull();
    });
  });

  describe('menu des choses à traiter', () => {
    it('signale qu’il reste des choses à traiter', async () => {
      const { page } = await setup();

      expect(page.querySelector('.bell .dot')).not.toBeNull();
    });

    it('détaille les tâches, au singulier comme au pluriel', async () => {
      const { page, click, text } = await setup();
      expect(page.querySelector('.todo-menu')).toBeNull();

      await click('.bell');

      expect(page.querySelector('.bell')!.getAttribute('aria-expanded')).toBe('true');
      expect(text('.todo-menu .dropdown-head strong')).toEqual(['À traiter']);
      expect(text('.todo-menu .dropdown-head .pill')).toEqual(['6']);
      expect(text('.todo-menu .dropdown-item strong')).toEqual([
        '2 dossiers à vérifier',
        '1 signalement ouvert',
        '0 demande d’aide à répondre',
        '3 paiements à vérifier',
      ]);
      expect(all_links(page, '.todo-menu a')).toEqual(['/verifications', '/reports', '/support', '/payments']);
    });

    it('se referme au second clic, sur Échap et au clic ailleurs', async () => {
      const { page, click, settle } = await setup();

      await click('.bell');
      await click('.bell');
      expect(page.querySelector('.todo-menu')).toBeNull();

      await click('.bell');
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      await settle();
      expect(page.querySelector('.todo-menu')).toBeNull();

      await click('.bell');
      document.body.click();
      await settle();
      expect(page.querySelector('.todo-menu')).toBeNull();
    });
  });

  describe('menu du compte', () => {
    it('présente le compte et ses liens', async () => {
      const { page, click, text } = await setup({ role: 'MODERATOR' });

      await click('.user-btn');

      expect(page.querySelector('.user-btn')!.getAttribute('aria-expanded')).toBe('true');
      expect(text('.user-menu .dropdown-user strong')).toEqual(['Awa Test']);
      expect(text('.user-menu .dropdown-user small')).toEqual(['awa@baara.test']);
      expect(all_links(page, '.user-menu a')).toEqual(['/account', '/team']);
    });

    it('ne garde ouvert qu’un menu à la fois', async () => {
      const { page, click } = await setup();

      await click('.bell');
      await click('.user-btn');

      expect(page.querySelector('.todo-menu')).toBeNull();
      expect(page.querySelector('.user-menu')).not.toBeNull();
    });

    it('change de thème sans se refermer', async () => {
      const { page, click, text } = await setup();
      await click('.user-btn');
      expect(text('.theme-row .tab')).toEqual(['Clair', 'Sombre', 'Système']);

      await click('.theme-row .tab:nth-child(2)');

      expect(theme.set).toHaveBeenCalledWith('dark');
      expect(page.querySelector('.user-menu')).not.toBeNull();
      expect(text('.theme-row .tab.on')).toEqual(['Sombre']);
    });

    it('déconnecte', async () => {
      const { all, click } = await setup();
      await click('.user-btn');

      all('.user-menu button.dropdown-link').at(-1)!.click();

      expect(logout).toHaveBeenCalledTimes(1);
    });
  });

  function all_links(page: HTMLElement, selector: string): (string | null)[] {
    return [...page.querySelectorAll(selector)].map((a) => a.getAttribute('href'));
  }
});
