import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { AdminApi } from './admin-api';

describe('AdminApi', () => {
  let api: AdminApi;
  let http: HttpTestingController;
  let changes: number;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(AdminApi);
    http = TestBed.inject(HttpTestingController);
    changes = 0;
    api.changed.subscribe(() => changes++);
  });

  afterEach(() => http.verify());

  it('signale une action réussie, pour que le menu recompte les tâches', async () => {
    const answered = api.answerSupport(4, 'Bonjour', false);
    http.expectOne((r) => r.url.endsWith('/support/tickets/4/answer')).flush({});
    await answered;
    expect(changes).toBe(1);
  });

  it('ne signale rien pour une lecture ni pour une action refusée', async () => {
    const read = api.supportTickets('OPEN');
    http.expectOne((r) => r.url.endsWith('/support/tickets')).flush([]);
    await read;

    const refused = api.closeSupport(4, '');
    http.expectOne((r) => r.url.endsWith('/support/tickets/4/close')).flush({}, { status: 409, statusText: 'Conflict' });
    await expect(refused).rejects.toBeTruthy();
    expect(changes).toBe(0);
  });
});
