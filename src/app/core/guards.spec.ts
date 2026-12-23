import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, CanActivateFn, provideRouter, RouterStateSnapshot, UrlTree } from '@angular/router';

import { AuthService } from './auth';
import { passwordGuard, rightGuard, signedInGuard, signedOutGuard } from './guards';
import { StaffRole, StaffView } from './models';

function staff(role: StaffRole, mustChangePassword = false): StaffView {
  return { id: 1, email: 'a@baara.test', fullName: 'Mariam Touré', role, status: 'ACTIVE', mustChangePassword, lastLoginAt: null };
}

describe('gardes des routes', () => {
  let auth: AuthService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideRouter([])] });
    auth = TestBed.inject(AuthService);
  });

  /** Résultat de la garde : true si l'écran s'ouvre, sinon l'adresse vers laquelle elle renvoie. */
  function run(guard: CanActivateFn): true | string {
    const result = TestBed.runInInjectionContext(() => guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot));
    if (result === true) return true;
    if (result instanceof UrlTree) return result.toString();
    throw new Error('résultat de garde inattendu');
  }

  describe('signedInGuard', () => {
    it('renvoie à la connexion sans session', () => {
      auth.staff.set(null);

      expect(run(signedInGuard)).toBe('/login');
    });

    it('impose de changer un mot de passe provisoire avant tout écran', () => {
      auth.staff.set(staff('SUPER_ADMIN', true));

      expect(run(signedInGuard)).toBe('/password');
    });

    it('ouvre le back-office à un membre connecté', () => {
      auth.staff.set(staff('SUPPORT'));

      expect(run(signedInGuard)).toBe(true);
    });
  });

  describe('passwordGuard', () => {
    it('réserve le changement de mot de passe à un membre connecté', () => {
      auth.staff.set(null);
      expect(run(passwordGuard)).toBe('/login');

      auth.staff.set(staff('SUPPORT', true));
      expect(run(passwordGuard)).toBe(true);
    });
  });

  describe('signedOutGuard', () => {
    it('montre la connexion seulement sans session', () => {
      auth.staff.set(null);
      expect(run(signedOutGuard)).toBe(true);

      auth.staff.set(staff('MODERATOR'));
      expect(run(signedOutGuard)).toBe('/');
    });
  });

  describe('rightGuard', () => {
    it('ouvre l’écran au rôle qui en a le droit', () => {
      auth.staff.set(staff('SUPER_ADMIN'));

      expect(run(rightGuard('admin'))).toBe(true);
    });

    it('renvoie au tableau de bord le rôle qui ne l’a pas', () => {
      auth.staff.set(staff('SUPPORT'));

      expect(run(rightGuard('admin'))).toBe('/');
      expect(run(rightGuard('moderate'))).toBe('/');
      expect(run(rightGuard('read'))).toBe(true);
    });

    it('refuse tout droit tant que le mot de passe est provisoire', () => {
      auth.staff.set(staff('SUPER_ADMIN', true));

      expect(run(rightGuard('read'))).toBe('/');
    });
  });
});
