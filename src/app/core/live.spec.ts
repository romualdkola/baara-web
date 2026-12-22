import { provideHttpClient } from '@angular/common/http';
import { Component, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { concerns, LiveService, parseLiveEvent } from './live';

@Component({ template: '' })
class Screen {
  reloads = 0;
  requestReloads = 0;

  constructor() {
    const live = inject(LiveService);
    live.on(['requests'], () => this.reloads++);
    live.on(['requests'], () => this.requestReloads++, () => 8);
  }
}

describe('temps réel', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({ providers: [provideHttpClient()] });
  });
  afterEach(() => vi.useRealTimers());

  const send = (live: LiveService, event: object) => live.receive(JSON.stringify(event));

  it('range chaque événement sous son sujet', () => {
    expect(concerns({ type: 'MISSION_ON_SITE' }, ['requests'])).toBe(true);
    expect(concerns({ type: 'PAYMENT_DECLARED' }, ['payments'])).toBe(true);
    expect(concerns({ type: 'SUPPORT_CHANGED' }, ['requests', 'reports'])).toBe(false);
    expect(concerns({ type: 'RESYNC' }, ['support'])).toBe(true);
  });

  it('ignore un message illisible', () => {
    expect(parseLiveEvent('pas du JSON')).toBeNull();
    expect(parseLiveEvent('null')).toBeNull();
    expect(parseLiveEvent('{"id":"4"}')).toBeNull();
    expect(parseLiveEvent('{"type":"REPORT_CREATED","id":"4"}')).toEqual({ type: 'REPORT_CREATED', id: '4' });
  });

  it('ne relit qu’une fois pour des événements rapprochés', () => {
    const screen = TestBed.createComponent(Screen).componentInstance;
    const live = TestBed.inject(LiveService);
    send(live, { type: 'REQUEST_CREATED', id: '7' });
    send(live, { type: 'REQUEST_CANCELLED', id: '7' });
    send(live, { type: 'SUPPORT_CHANGED', id: '7' });
    vi.advanceTimersByTime(1000);
    expect(screen.reloads).toBe(1);
  });

  it('ne relit la fiche que pour sa demande, désignée par requestId pour une mission', () => {
    const screen = TestBed.createComponent(Screen).componentInstance;
    const live = TestBed.inject(LiveService);
    send(live, { type: 'MISSION_ON_SITE', id: '8', requestId: '3' });
    vi.advanceTimersByTime(1000);
    expect(screen.requestReloads).toBe(0);
    send(live, { type: 'MISSION_ON_SITE', id: '2', requestId: '8' });
    vi.advanceTimersByTime(1000);
    expect(screen.requestReloads).toBe(1);
  });

  it('se tait une fois l’écran fermé', () => {
    const fixture = TestBed.createComponent(Screen);
    const live = TestBed.inject(LiveService);
    fixture.destroy();
    send(live, { type: 'REQUEST_CREATED', id: '7' });
    vi.advanceTimersByTime(1000);
    expect(fixture.componentInstance.reloads).toBe(0);
  });
});
