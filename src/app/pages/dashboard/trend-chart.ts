import { Component, computed, effect, inject, signal } from '@angular/core';

import { AdminApi } from '../../core/admin-api';
import { errorMessage } from '../../core/auth';
import { DayPoint } from '../../core/models';

type Metric = 'requestsPublished' | 'missionsCompleted' | 'volumePaidFcfa' | 'newAccounts';

const METRICS: { key: Metric; label: string; unit: string }[] = [
  { key: 'requestsPublished', label: 'Demandes', unit: 'demande' },
  { key: 'missionsCompleted', label: 'Missions terminées', unit: 'mission' },
  { key: 'newAccounts', label: 'Inscriptions', unit: 'inscription' },
  { key: 'volumePaidFcfa', label: 'Volume payé', unit: 'FCFA' },
];

const number = new Intl.NumberFormat('fr-FR');
const dayLabel = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/** Courbes du tableau de bord : une barre par jour sur 30 ou 90 jours, pour l'indicateur choisi. */
@Component({
  selector: 'app-trend-chart',
  styles: `
    .head-tools {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
    }
    .summary {
      display: flex;
      flex-wrap: wrap;
      gap: 6px 28px;
      align-items: baseline;
    }
    .summary strong {
      font-family: var(--brand);
      font-size: 26px;
      font-weight: 800;
      color: var(--ink);
    }
    .readout {
      margin-left: auto;
      font-size: 13px;
      color: var(--muted);
      min-height: 20px;
    }
    .readout b {
      color: var(--ink);
    }
    .summary > span:first-child {
      display: inline-flex;
      align-items: baseline;
      gap: 8px;
    }
    .plot {
      position: relative;
      height: 220px;
      margin-left: 44px;
      margin-bottom: 26px;
    }
    .plot svg {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      overflow: visible;
    }
    .grid-line {
      position: absolute;
      left: 0;
      right: 0;
      border-top: 1px dashed var(--line);
    }
    .y {
      position: absolute;
      left: -44px;
      width: 36px;
      text-align: right;
      transform: translateY(-50%);
      font-size: 11px;
      color: var(--muted);
    }
    .x {
      position: absolute;
      top: calc(100% + 8px);
      transform: translateX(-50%);
      font-size: 11px;
      color: var(--muted);
      white-space: nowrap;
    }
    .x.last {
      transform: translateX(-100%);
    }
    .bar {
      fill: var(--terra);
      opacity: 0.85;
    }
    .bar.today {
      fill: var(--yellow);
      opacity: 1;
    }
    .bar.on {
      opacity: 1;
      fill: var(--terra-dark);
    }
    .hit {
      fill: transparent;
      cursor: crosshair;
    }
    @media (max-width: 600px) {
      .readout {
        margin-left: 0;
        width: 100%;
      }
    }
  `,
  template: `
    <section class="card flush">
      <div class="card-header">
        <div class="card-title">
          <h2>Évolution</h2>
          <span class="muted">Un point par jour, heure d’Abidjan</span>
        </div>
        <div class="head-tools">
          <div class="tabs" role="group" aria-label="Indicateur">
            @for (m of metrics; track m.key) {
              <button type="button" class="tab" [class.on]="metric() === m.key" [attr.aria-pressed]="metric() === m.key"
                (click)="metric.set(m.key)">{{ m.label }}</button>
            }
          </div>
          <div class="tabs" role="group" aria-label="Durée">
            @for (n of [30, 90]; track n) {
              <button type="button" class="tab" [class.on]="days() === n" [attr.aria-pressed]="days() === n"
                (click)="days.set(n)">{{ n }} j</button>
            }
          </div>
        </div>
      </div>
      <div class="card-body">
        @if (error()) {
          <div class="notice terra" role="alert">{{ error() }}</div>
        } @else if (chart(); as c) {
          <div class="summary">
            <span><strong>{{ c.total }}</strong> <span class="muted">sur {{ days() }} jours</span></span>
            <span class="muted">Meilleur jour : <b>{{ c.best }}</b></span>
            <span class="readout" aria-live="polite">
              @if (hovered(); as h) {
                {{ h.date }} · <b>{{ h.value }}</b>
              } @else {
                Survolez une barre pour le détail
              }
            </span>
          </div>
          <div class="plot" role="img" [attr.aria-label]="c.description">
            @for (t of c.ticks; track t.pct) {
              <span class="grid-line" [style.top.%]="100 - t.pct"></span>
              <span class="y" [style.top.%]="100 - t.pct">{{ t.label }}</span>
            }
            <svg [attr.viewBox]="'0 0 ' + c.bars.length + ' 100'" preserveAspectRatio="none" aria-hidden="true">
              @for (b of c.bars; track b.day; let i = $index) {
                <rect class="bar" [class.today]="b.today" [class.on]="i === hover()" [attr.x]="i + 0.15" [attr.y]="100 - b.pct"
                  width="0.7" [attr.height]="b.pct" />
                <rect class="hit" [attr.x]="i" y="0" width="1" height="100" (mouseenter)="hover.set(i)" (mouseleave)="hover.set(null)" />
              }
            </svg>
            @for (b of c.bars; track b.day; let i = $index) {
              @if (b.label) {
                <span class="x" [class.last]="b.today" [style.left.%]="((i + 0.5) / c.bars.length) * 100">{{ b.label }}</span>
              }
            }
          </div>
        } @else {
          <p class="muted" style="margin: 0">Chargement…</p>
        }
      </div>
    </section>
  `,
})
export class TrendChart {
  private readonly api = inject(AdminApi);

  protected readonly metrics = METRICS;

  protected readonly metric = signal<Metric>('requestsPublished');
  protected readonly days = signal(30);
  protected readonly hover = signal<number | null>(null);
  protected readonly error = signal<string | null>(null);
  private readonly points = signal<DayPoint[] | null>(null);

  protected readonly chart = computed(() => {
    const points = this.points();
    if (!points?.length) return null;
    const key = this.metric();
    const meta = METRICS.find((m) => m.key === key)!;
    const values = points.map((p) => p[key]);
    const max = Math.max(...values);
    const top = niceTop(max);
    const every = points.length > 45 ? 14 : 7;
    const bars = points.map((p, i) => {
      const pct = top ? (p[key] / top) * 100 : 0;
      return {
        day: p.day,
        pct: p[key] ? Math.max(pct, 1.5) : 0,
        today: i === points.length - 1,
        label: (points.length - 1 - i) % every === 0 ? dayLabel.format(new Date(p.day)) : '',
      };
    });
    const ticks = [0, 50, 100].map((pct) => ({ pct, label: short((top * pct) / 100) }));
    const total = values.reduce((a, b) => a + b, 0);
    const bestIndex = values.indexOf(max);
    return {
      bars,
      ticks,
      total: format(total, meta.unit),
      best: max ? `${dayLabel.format(new Date(points[bestIndex].day))} (${format(max, meta.unit)})` : '—',
      description: `${meta.label} sur ${points.length} jours : ${format(total, meta.unit)} au total.`,
    };
  });

  protected readonly hovered = computed(() => {
    const i = this.hover();
    const p = i === null ? null : this.points()?.[i];
    if (!p) return null;
    const meta = METRICS.find((m) => m.key === this.metric())!;
    return {
      date: new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(p.day)),
      value: format(p[this.metric()], meta.unit),
    };
  });

  constructor() {
    effect(() => {
      const days = this.days();
      this.api
        .series(days)
        .then((points) => {
          this.points.set(points);
          this.error.set(null);
        })
        .catch((e) => this.error.set(errorMessage(e)));
    });
  }
}

/** Haut de l'axe : un chiffre rond juste au-dessus du maximum. */
function niceTop(max: number): number {
  if (max <= 0) return 0;
  if (max <= 4) return 4;
  const magnitude = 10 ** Math.floor(Math.log10(max));
  const step = [1, 2, 2.5, 5, 10].find((s) => s * magnitude >= max)!;
  return step * magnitude;
}

function short(value: number): string {
  if (value >= 1_000_000) return `${number.format(Math.round(value / 100_000) / 10)} M`;
  if (value >= 10_000) return `${number.format(Math.round(value / 1000))} k`;
  return number.format(Math.round(value));
}

function format(value: number, unit: string): string {
  if (unit === 'FCFA') return `${number.format(value)} FCFA`;
  return `${number.format(value)} ${unit}${value > 1 ? 's' : ''}`;
}
