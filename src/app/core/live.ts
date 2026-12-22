import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { Client } from '@stomp/stompjs';
import { debounceTime, filter, Subject } from 'rxjs';

import { environment } from '../../environments/environment';
import { AuthService } from './auth';

/** Changement survenu dans l'app : son type et des identifiants, jamais de contenu (voir StaffRelay côté API). */
export interface LiveEvent {
  type: string;
  id?: string;
  requestId?: string;
}

/** Types d'événements par sujet, reconnus à leur début (MISSION_EN_ROUTE, MISSION_ON_SITE…). */
const TOPICS = {
  requests: ['REQUEST_', 'PROPOSAL_', 'MISSION_', 'INVITATION'],
  verifications: ['VERIFICATION_'],
  reports: ['REPORT_'],
  support: ['SUPPORT_'],
  payments: ['PAYMENT_'],
} as const;
export type LiveTopic = keyof typeof TOPICS;

/** Reconnexion, ou événement qui a pu être manqué : tous les écrans relisent leurs données. */
const RESYNC: LiveEvent = { type: 'RESYNC' };
const STAFF_TOPIC = '/topic/staff.events';
/** Plusieurs événements rapprochés (une demande prévient dix artisans) ne valent qu'une relecture. */
const SETTLE_MS = 600;
const HEARTBEAT_MS = 20_000;
const RETRY_MS = 2_000;
const MAX_RETRY_MS = 60_000;

export function concerns(event: LiveEvent, topics: readonly LiveTopic[]): boolean {
  return event.type === RESYNC.type || topics.some((t) => TOPICS[t].some((prefix) => event.type.startsWith(prefix)));
}

/** Lit un message du canal ; null s'il est illisible. */
export function parseLiveEvent(body: string): LiveEvent | null {
  try {
    const data: unknown = JSON.parse(body);
    if (!data || typeof data !== 'object' || typeof (data as LiveEvent).type !== 'string') return null;
    return data as LiveEvent;
  } catch {
    return null;
  }
}

/**
 * Temps réel du back-office : tant que le cadre est ouvert, l'onglet reste connecté à l'API et apprend ce qui change dans
 * l'app mobile. En cas de coupure il se reconnecte seul ; les compteurs relus chaque minute prennent le relais.
 */
@Injectable({ providedIn: 'root' })
export class LiveService {
  private readonly auth = inject(AuthService);
  private readonly events = new Subject<LiveEvent>();
  private client: Client | null = null;
  private wanted = false;
  /** Une coupure ou une tentative ratée : des événements ont pu être manqués. */
  private missed = false;
  private tokenRefused = false;

  readonly connected = signal(false);

  async start(): Promise<void> {
    if (this.wanted) return;
    this.wanted = true;
    const { Client, ReconnectionTimeMode } = await import('@stomp/stompjs');
    if (!this.wanted || this.client) return;
    const client = new Client({
      brokerURL: `${environment.apiUrl.replace(/^http/, 'ws')}/ws/v2`,
      heartbeatIncoming: HEARTBEAT_MS,
      heartbeatOutgoing: HEARTBEAT_MS,
      reconnectDelay: RETRY_MS,
      maxReconnectDelay: MAX_RETRY_MS,
      reconnectTimeMode: ReconnectionTimeMode.EXPONENTIAL,
      beforeConnect: async () => {
        // Refus de l'API : le jeton a expiré, on le renouvelle avant de réessayer
        if (this.tokenRefused) {
          this.tokenRefused = false;
          await this.auth.refresh().catch(() => undefined);
        }
        client.connectHeaders = { Authorization: `Bearer ${this.auth.accessToken ?? ''}` };
      },
      onConnect: () => {
        client.subscribe(STAFF_TOPIC, (message) => this.receive(message.body));
        this.connected.set(true);
        if (this.missed) this.events.next(RESYNC);
        this.missed = false;
      },
      onStompError: () => (this.tokenRefused = true),
      onWebSocketClose: () => {
        this.missed = true;
        this.connected.set(false);
      },
    });
    this.client = client;
    client.activate();
  }

  stop(): void {
    this.wanted = false;
    this.missed = false;
    this.connected.set(false);
    void this.client?.deactivate();
    this.client = null;
  }

  receive(body: string): void {
    const event = parseLiveEvent(body);
    if (event) this.events.next(event);
  }

  /**
   * Relit les données d'un écran quand l'un de ces sujets change, jusqu'à la fermeture de l'écran. À appeler dans un
   * constructeur. requestId limite aux événements d'une demande.
   */
  on(topics: readonly LiveTopic[], reload: () => void, requestId?: () => number): void {
    this.events
      .pipe(
        filter((e) => concerns(e, topics)),
        filter((e) => !requestId || e.type === RESYNC.type || Number(e.requestId ?? e.id) === requestId()),
        debounceTime(SETTLE_MS),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe(() => reload());
  }
}
