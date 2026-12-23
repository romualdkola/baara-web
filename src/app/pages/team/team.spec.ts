import { TestBed } from '@angular/core/testing';

import { AdminApi } from '../../core/admin-api';
import { AuthService } from '../../core/auth';
import { StaffView } from '../../core/models';
import { TeamPage } from './team';

const member = (id: number, role: StaffView['role']): StaffView => ({
  id,
  email: `membre${id}@bolodem.test`,
  fullName: `Membre ${id}`,
  role,
  status: 'ACTIVE',
  mustChangePassword: false,
  lastLoginAt: null,
});

async function open(updateStaff: (id: number, changes: object) => Promise<StaffView>) {
  const calls: object[] = [];
  const api = {
    staff: async () => [member(1, 'SUPER_ADMIN'), member(2, 'SUPPORT')],
    updateStaff: (id: number, changes: object) => {
      calls.push(changes);
      return updateStaff(id, changes);
    },
  };
  TestBed.configureTestingModule({
    imports: [TeamPage],
    providers: [
      { provide: AdminApi, useValue: api },
      { provide: AuthService, useValue: { can: () => true, staff: () => member(1, 'SUPER_ADMIN') } },
    ],
  });
  const fixture = TestBed.createComponent(TeamPage);
  const settle = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  await settle();
  const root = fixture.nativeElement as HTMLElement;
  const roleMenu = () => root.querySelector('select[aria-label="Rôle de Membre 2"]') as HTMLSelectElement;
  const choose = async (role: string) => {
    const menu = roleMenu();
    menu.value = role;
    menu.dispatchEvent(new Event('change'));
    await settle();
    // Le formulaire écrit la valeur d'un menu au tour suivant
    await new Promise((resolve) => setTimeout(resolve));
    await settle();
  };
  const typeCode = async (code: string) => {
    const input = root.querySelector('input[name="totpCode"]') as HTMLInputElement;
    input.value = code;
    input.dispatchEvent(new Event('input'));
    await settle();
  };
  return { root, roleMenu, choose, typeCode, calls };
}

describe('équipe : changement de rôle', () => {
  it('sans code, rien n’est envoyé et le menu revient au rôle enregistré', async () => {
    const page = await open(async () => member(2, 'MODERATOR'));

    await page.choose('MODERATOR');

    expect(page.calls).toEqual([]);
    expect(page.root.textContent).toContain('Saisissez d’abord le code');
    expect(page.roleMenu().value).toBe('SUPPORT');
  });

  it('refusé par l’API, le menu revient aussi au rôle enregistré', async () => {
    const page = await open(async () => Promise.reject(new Error('refusé')));
    await page.typeCode('123456');

    await page.choose('MODERATOR');

    expect(page.calls).toEqual([{ role: 'MODERATOR', totpCode: '123456' }]);
    expect(page.roleMenu().value).toBe('SUPPORT');
  });

  it('avec un code, le rôle change et le code est effacé de l’écran', async () => {
    const page = await open(async () => member(2, 'MODERATOR'));
    await page.typeCode('123456');

    await page.choose('MODERATOR');

    expect(page.roleMenu().value).toBe('MODERATOR');
    expect((page.root.querySelector('input[name="totpCode"]') as HTMLInputElement).value).toBe('');
  });
});
