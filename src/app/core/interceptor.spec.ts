import { HttpClient, HttpErrorResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { vi } from 'vitest';

import { environment } from '../../environments/environment';
import { authInterceptor } from './interceptor';

const API = `${environment.apiUrl}/api/v2`;
const ACCESS = 'baara.access';
const REFRESH = 'baara.refresh';

/** Laisse passer les promesses en attente (le renouvellement du jeton en est une). */
const settle = () => new Promise<void>((resolve) => setTimeout(resolve));

describe('authInterceptor', () => {
  let http: HttpClient;
  let server: HttpTestingController;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpClient);
    server = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    server.verify();
    sessionStorage.clear();
  });

  it('ajoute le jeton d’accès aux appels de l’API', () => {
    sessionStorage.setItem(ACCESS, 'jeton');

    http.get(`${API}/admin/me`).subscribe();

    const call = server.expectOne(`${API}/admin/me`);
    expect(call.request.headers.get('Authorization')).toBe('Bearer jeton');
    call.flush({});
  });

  it('n’envoie pas d’en-tête sans session', () => {
    http.get(`${API}/admin/me`).subscribe({ error: () => undefined });

    const call = server.expectOne(`${API}/admin/me`);
    expect(call.request.headers.has('Authorization')).toBe(false);
    call.flush(null, { status: 403, statusText: 'Forbidden' });
  });

  it('n’envoie jamais le jeton à un autre site', () => {
    sessionStorage.setItem(ACCESS, 'jeton');

    http.get('https://exemple.test/police.css').subscribe();

    const call = server.expectOne('https://exemple.test/police.css');
    expect(call.request.headers.has('Authorization')).toBe(false);
    call.flush('');
  });

  it('n’envoie pas le jeton aux routes de connexion et n’y tente aucun renouvellement', async () => {
    sessionStorage.setItem(ACCESS, 'jeton');
    sessionStorage.setItem(REFRESH, 'renouvellement');

    const failed = firstValueFrom(http.post(`${API}/auth/staff/login`, {})).catch((e: unknown) => e);
    const call = server.expectOne(`${API}/auth/staff/login`);
    expect(call.request.headers.has('Authorization')).toBe(false);
    call.flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(((await failed) as HttpErrorResponse).status).toBe(401);
    server.expectNone(`${API}/auth/refresh`);
  });

  it('sur un 401, renouvelle les jetons puis rejoue la requête avec le nouveau', async () => {
    sessionStorage.setItem(ACCESS, 'ancien');
    sessionStorage.setItem(REFRESH, 'renouvellement');

    const answer = firstValueFrom(http.get<{ ok: boolean }>(`${API}/admin/dashboard`));
    server.expectOne(`${API}/admin/dashboard`).flush(null, { status: 401, statusText: 'Unauthorized' });
    const refresh = server.expectOne(`${API}/auth/refresh`);
    expect(refresh.request.body).toEqual({ refreshToken: 'renouvellement' });
    refresh.flush({ accessToken: 'nouveau', refreshToken: 'renouvellement-2' });
    await settle();

    const replay = server.expectOne(`${API}/admin/dashboard`);
    expect(replay.request.headers.get('Authorization')).toBe('Bearer nouveau');
    replay.flush({ ok: true });

    expect(await answer).toEqual({ ok: true });
    expect(sessionStorage.getItem(ACCESS)).toBe('nouveau');
    expect(sessionStorage.getItem(REFRESH)).toBe('renouvellement-2');
  });

  it('ne renouvelle qu’une fois pour plusieurs requêtes refusées ensemble', async () => {
    sessionStorage.setItem(ACCESS, 'ancien');
    sessionStorage.setItem(REFRESH, 'renouvellement');

    const first = firstValueFrom(http.get(`${API}/admin/providers`));
    const second = firstValueFrom(http.get(`${API}/admin/clients`));
    server.expectOne(`${API}/admin/providers`).flush(null, { status: 401, statusText: 'Unauthorized' });
    server.expectOne(`${API}/admin/clients`).flush(null, { status: 401, statusText: 'Unauthorized' });
    server.expectOne(`${API}/auth/refresh`).flush({ accessToken: 'nouveau', refreshToken: 'renouvellement-2' });
    await settle();

    server.expectOne(`${API}/admin/providers`).flush([]);
    server.expectOne(`${API}/admin/clients`).flush([]);
    expect(await Promise.all([first, second])).toEqual([[], []]);
  });

  it('ferme la session et revient à la connexion quand le renouvellement échoue', async () => {
    sessionStorage.setItem(ACCESS, 'ancien');
    sessionStorage.setItem(REFRESH, 'renouvellement');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);

    const failed = firstValueFrom(http.get(`${API}/admin/dashboard`)).catch((e: unknown) => e);
    server.expectOne(`${API}/admin/dashboard`).flush(null, { status: 401, statusText: 'Unauthorized' });
    server.expectOne(`${API}/auth/refresh`).flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(((await failed) as HttpErrorResponse).status).toBe(401);
    expect(sessionStorage.getItem(ACCESS)).toBeNull();
    expect(sessionStorage.getItem(REFRESH)).toBeNull();
    expect(navigate).toHaveBeenCalledWith('/login');
  });

  it('laisse passer les autres erreurs sans renouveler', async () => {
    sessionStorage.setItem(ACCESS, 'jeton');
    sessionStorage.setItem(REFRESH, 'renouvellement');

    const failed = firstValueFrom(http.get(`${API}/admin/journal`)).catch((e: unknown) => e);
    server.expectOne(`${API}/admin/journal`).flush(null, { status: 403, statusText: 'Forbidden' });

    expect(((await failed) as HttpErrorResponse).status).toBe(403);
    server.expectNone(`${API}/auth/refresh`);
  });
});
