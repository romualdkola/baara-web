import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { AdminApi } from '../../core/admin-api';
import { AuthService } from '../../core/auth';
import { AdminAppConfig, AppConfig } from '../../core/models';
import { AppConfigPage } from './app-config';

const CONFIG: AppConfig = {
  minVersion: '1.2.0',
  latestVersion: '1.4.0',
  maintenance: false,
  maintenanceMessage: null,
  androidStoreUrl: 'https://play.google.com/store/apps/details?id=demo',
  iosStoreUrl: 'https://apps.apple.com/app/id1',
};
const NOW = '2026-12-23T10:00:00Z';

describe('Écran de configuration de l’app', () => {
  const updateAppConfig = vi.fn();
  const journal = vi.fn();

  beforeEach(() => {
    // jsdom ne fournit pas showModal()
    HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    updateAppConfig.mockReset().mockImplementation(
      (changes: Partial<AppConfig>): Promise<AdminAppConfig> =>
        Promise.resolve({ config: { ...CONFIG, ...changes }, updatedBy: 1, updatedAt: NOW }),
    );
    journal.mockReset().mockResolvedValue([
      { id: 9, action: 'APP_CONFIG_UPDATED', targetType: 'APP_CONFIG', targetId: null, targetLabel: null, note: 'Version minimale : 1.2.0', staffId: 1, staffName: 'Awa Test', createdAt: NOW },
    ]);
  });

  async function setup({ admin = true } = {}) {
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { can: (right: string) => admin || right !== 'admin' } },
        {
          provide: AdminApi,
          useValue: {
            appConfig: () => Promise.resolve<AdminAppConfig>({ config: CONFIG, updatedBy: 1, updatedAt: NOW }),
            updateAppConfig,
            journal,
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(AppConfigPage);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    const settle = () => fixture.whenStable();
    const field = (name: string) => page.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[name="${name}"]`)!;
    const button = (label: string) =>
      [...page.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent.trim() === label)!;
    const text = (selector: string) => [...page.querySelectorAll(selector)].map((e) => e.textContent.replace(/\s+/g, ' ').trim());
    return {
      page,
      settle,
      field,
      button,
      text,
      type: async (name: string, value: string) => {
        field(name).value = value;
        field(name).dispatchEvent(new Event('input'));
        await settle();
      },
      click: async (label: string) => {
        button(label).click();
        await settle();
      },
      submit: async () => {
        page.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
        await settle();
      },
    };
  }

  it('affiche les réglages en vigueur', async () => {
    const { field, page } = await setup();

    expect(field('minVersion').value).toBe('1.2.0');
    expect(field('latestVersion').value).toBe('1.4.0');
    expect(field('maintenanceMessage').value).toBe('');
    expect(field('androidStoreUrl').value).toBe(CONFIG.androidStoreUrl);
    expect(page.querySelector('[role="switch"]')!.getAttribute('aria-checked')).toBe('false');
  });

  it('laisse le super admin modifier, sans rien à enregistrer au départ', async () => {
    const { button, field } = await setup();

    expect(field('minVersion').disabled).toBe(false);
    expect(button('Enregistrer').disabled).toBe(true);
    expect(button('Annuler').disabled).toBe(true);
  });

  it('montre la configuration au reste de l’équipe sans permettre de la changer', async () => {
    const { button, field, page, text } = await setup({ admin: false });

    expect(text('.notice')).toContain('Seul un super admin peut modifier cette configuration.');
    expect(field('minVersion').disabled).toBe(true);
    expect(page.querySelector<HTMLButtonElement>('[role="switch"]')!.disabled).toBe(true);
    expect(button('Enregistrer')).toBeUndefined();
    expect(text('h3')).toEqual(['Ce que voient les utilisateurs']);
    expect(journal).not.toHaveBeenCalled();
  });

  it('décrit ce que voient les utilisateurs, au fil de la saisie', async () => {
    const { text, type } = await setup();
    expect(text('.effects li')).toEqual([
      'Avant 1.2.0 : mise à jour imposée.',
      'Avant 1.4.0 : un bandeau propose la mise à jour, que l’on peut fermer.',
    ]);

    await type('minVersion', '1.3.0');

    expect(text('.effects li')[0]).toBe('Avant 1.3.0 : mise à jour imposée.');
  });

  it('liste les dernières modifications pour le super admin', async () => {
    const { text } = await setup();

    expect(journal).toHaveBeenCalledWith({ targetType: 'APP_CONFIG', limit: 10 });
    expect(text('.entry p')).toEqual(['Version minimale : 1.2.0']);
    expect(text('.entry span')[0]).toContain('Awa Test');
  });

  it('signale une saisie incorrecte et bloque l’enregistrement', async () => {
    const { button, text, type } = await setup();

    await type('latestVersion', '1.0');

    expect(text('.notice.terra.small')).toEqual(['La dernière version ne peut pas précéder la version minimale.']);
    expect(button('Enregistrer').disabled).toBe(true);
  });

  it('enregistre directement un changement sans risque, et seulement ce qui a changé', async () => {
    const { button, page, submit, text, type } = await setup();
    await type('latestVersion', ' 1.5.0 ');
    expect(button('Enregistrer').disabled).toBe(false);

    await submit();

    expect(page.querySelector('dialog')).toBeNull();
    expect(updateAppConfig).toHaveBeenCalledWith({ latestVersion: '1.5.0' });
    expect(text('[role="status"]')).toEqual(['Configuration enregistrée. Les téléphones la reçoivent dans les 5 minutes.']);
    expect(button('Enregistrer').disabled).toBe(true);
  });

  it('demande confirmation avant de bloquer des utilisateurs', async () => {
    const { click, page, submit, text } = await setup();
    page.querySelector<HTMLButtonElement>('[role="switch"]')!.click();
    await submit();

    expect(updateAppConfig).not.toHaveBeenCalled();
    expect(text('dialog h2')).toEqual(['Bloquer l’app pour des utilisateurs ?']);
    expect(text('dialog .notice p')).toEqual(['L’app sera remplacée par l’écran de maintenance, pour tout le monde.']);

    await click('Confirmer');

    expect(updateAppConfig).toHaveBeenCalledWith({ maintenance: true });
    expect(page.querySelector('dialog')).toBeNull();
  });

  it('prévient aussi quand la version minimale est relevée', async () => {
    const { submit, text, type } = await setup();
    await type('minVersion', '1.3.0');

    await submit();

    expect(text('dialog .notice p')).toEqual(['Les versions avant 1.3.0 ne pourront plus s’ouvrir sans mise à jour.']);
  });

  it('revient aux réglages en vigueur avec Annuler', async () => {
    const { button, click, field, type } = await setup();
    await type('minVersion', '9.9.9');

    await click('Annuler');

    expect(field('minVersion').value).toBe('1.2.0');
    expect(button('Enregistrer').disabled).toBe(true);
  });

  it('compte les caractères du message de maintenance', async () => {
    const { text, type } = await setup();

    await type('maintenanceMessage', 'Retour à 14 h');

    expect(text('.counter')).toEqual(['13/300 · vide : message par défaut']);
  });
});
