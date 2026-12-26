import { Routes } from '@angular/router';

import { passwordGuard, rightGuard, signedInGuard, signedOutGuard } from './core/guards';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [signedOutGuard],
    title: 'Connexion · Bolodem',
    loadComponent: () => import('./pages/login/login').then((m) => m.LoginPage),
  },
  {
    path: 'password',
    canActivate: [passwordGuard],
    title: 'Mot de passe · Bolodem',
    loadComponent: () => import('./pages/login/password').then((m) => m.PasswordPage),
  },
  {
    path: '',
    canActivate: [signedInGuard],
    loadComponent: () => import('./pages/shell/shell').then((m) => m.Shell),
    children: [
      { path: '', pathMatch: 'full', title: 'Tableau de bord · Bolodem', loadComponent: () => import('./pages/dashboard/dashboard').then((m) => m.DashboardPage) },
      { path: 'verifications', title: 'Vérifications · Bolodem', loadComponent: () => import('./pages/verifications/queue').then((m) => m.VerificationQueuePage) },
      { path: 'verifications/:id', title: 'Dossier · Bolodem', loadComponent: () => import('./pages/verifications/review').then((m) => m.ReviewPage) },
      { path: 'providers', title: 'Prestataires · Bolodem', loadComponent: () => import('./pages/providers/providers').then((m) => m.ProvidersPage) },
      { path: 'providers/:id', title: 'Prestataire · Bolodem', loadComponent: () => import('./pages/providers/provider').then((m) => m.ProviderPage) },
      { path: 'clients', title: 'Clients · Bolodem', loadComponent: () => import('./pages/clients/clients').then((m) => m.ClientsPage) },
      { path: 'requests', title: 'Demandes et missions · Bolodem', loadComponent: () => import('./pages/requests/requests').then((m) => m.RequestsPage) },
      { path: 'mission-outcomes', title: 'Suivi des missions · Bolodem', loadComponent: () => import('./pages/mission-outcomes/mission-outcomes').then((m) => m.MissionOutcomesPage) },
      { path: 'requests/:id', title: 'Demande · Bolodem', loadComponent: () => import('./pages/requests/request').then((m) => m.RequestPage) },
      { path: 'reports', title: 'Signalements · Bolodem', loadComponent: () => import('./pages/reports/reports').then((m) => m.ReportsPage) },
      { path: 'reports/:id', title: 'Signalement · Bolodem', loadComponent: () => import('./pages/reports/report').then((m) => m.ReportPage) },
      { path: 'support', title: 'Demandes d’aide · Bolodem', loadComponent: () => import('./pages/support/tickets').then((m) => m.SupportTicketsPage) },
      { path: 'support/:id', title: 'Demande d’aide · Bolodem', loadComponent: () => import('./pages/support/ticket').then((m) => m.SupportTicketPage) },
      { path: 'plans', title: 'Plans · Bolodem', loadComponent: () => import('./pages/plans/plans').then((m) => m.PlansPage) },
      { path: 'payments', title: 'Paiements · Bolodem', loadComponent: () => import('./pages/payments/payments').then((m) => m.PaymentsPage) },
      { path: 'trades', title: 'Métiers · Bolodem', loadComponent: () => import('./pages/trades/trades').then((m) => m.TradesPage) },
      { path: 'cities', title: 'Pays et villes · Bolodem', loadComponent: () => import('./pages/cities/cities').then((m) => m.CitiesPage) },
      { path: 'account', title: 'Mon compte · Bolodem', loadComponent: () => import('./pages/account/account').then((m) => m.AccountPage) },
      {
        path: 'journal',
        title: 'Journal · Bolodem',
        canActivate: [rightGuard('admin')],
        loadComponent: () => import('./pages/journal/journal').then((m) => m.JournalPage),
      },
      {
        path: 'notifications',
        title: 'Notifications · Bolodem',
        canActivate: [rightGuard('admin')],
        loadComponent: () => import('./pages/notifications/notifications').then((m) => m.NotificationsPage),
      },
      {
        path: 'app-config',
        title: 'Configuration de l’app · Bolodem',
        canActivate: [rightGuard('read')],
        loadComponent: () => import('./pages/app-config/app-config').then((m) => m.AppConfigPage),
      },
      {
        path: 'legal',
        title: 'Textes légaux · Bolodem',
        canActivate: [rightGuard('read')],
        loadComponent: () => import('./pages/legal/legal').then((m) => m.LegalPage),
      },
      {
        path: 'team',
        title: 'Équipe · Bolodem',
        canActivate: [rightGuard('read')],
        loadComponent: () => import('./pages/team/team').then((m) => m.TeamPage),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
