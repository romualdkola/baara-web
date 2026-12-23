import { Injectable } from '@angular/core';

/** Sans clavier ni souris pendant ce temps, la session du back-office est fermée. */
export const IDLE_LIMIT_MS = 15 * 60 * 1000;
const CHECK_EVERY_MS = 30 * 1000;
/** Le dernier geste est noté dans l'onglet au plus toutes les 5 secondes : la souris en envoie des dizaines par seconde. */
const SAVE_EVERY_MS = 5 * 1000;
const LAST_ACTIVITY = 'baara.lastActivity';
const ACTIVITY_EVENTS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'] as const;

/**
 * Ferme la session d'un poste laissé ouvert : le back-office donne accès aux pièces d'identité et aux numéros qui
 * reçoivent l'argent, et sa session se renouvelle toute seule tant que l'onglet reste ouvert.
 *
 * Le délai est jugé à chaque geste, pas seulement par le minuteur : en veille, le minuteur ne tourne pas, et le premier
 * mouvement de souris au réveil ne doit pas remettre le compte à zéro. Le dernier geste est gardé dans l'onglet, pour
 * qu'un rechargement ou un onglet restauré ne le remette pas à zéro non plus.
 */
@Injectable({ providedIn: 'root' })
export class IdleWatch {
  private lastActivity = 0;
  private lastSaved = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private onIdle: (() => void) | null = null;

  private readonly touch = () => {
    if (this.expireIfIdle()) return;
    this.lastActivity = Date.now();
    if (this.lastActivity - this.lastSaved >= SAVE_EVERY_MS) this.save();
  };

  start(onIdle: () => void): void {
    const resumed = Number(sessionStorage.getItem(LAST_ACTIVITY));
    this.stop();
    this.onIdle = onIdle;
    this.lastActivity = resumed > 0 ? resumed : Date.now();
    if (this.expireIfIdle()) return;
    this.save();
    ACTIVITY_EVENTS.forEach((name) => document.addEventListener(name, this.touch, { passive: true }));
    this.timer = setInterval(() => this.expireIfIdle(), CHECK_EVERY_MS);
  }

  /** Arrête la surveillance et oublie le dernier geste : la prochaine session repart de zéro. */
  stop(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    this.onIdle = null;
    ACTIVITY_EVENTS.forEach((name) => document.removeEventListener(name, this.touch));
    sessionStorage.removeItem(LAST_ACTIVITY);
  }

  private expireIfIdle(): boolean {
    if (Date.now() - this.lastActivity < IDLE_LIMIT_MS) return false;
    const onIdle = this.onIdle;
    this.stop();
    onIdle?.();
    return true;
  }

  private save(): void {
    this.lastSaved = this.lastActivity;
    sessionStorage.setItem(LAST_ACTIVITY, String(this.lastActivity));
  }
}
