import { Component, computed, inject, input, signal } from '@angular/core';

import { AdminApi } from '../../core/admin-api';
import { Dashboard } from '../../core/models';
import { BrandSymbol } from '../../shared/brand';
import { FcfaPipe, RatingPipe } from '../../shared/format';
import { Icon } from '../../shared/icon';
import { sparkline } from './sparkline';

const DAYS = 30;

/** Les chiffres de la période : bandeau terre cuite à motifs avec le logo, la courbe des demandes, et quatre tuiles posées dessus. */
@Component({
  selector: 'app-stats-widget',
  imports: [FcfaPipe, RatingPipe, Icon, BrandSymbol],
  styles: `
    :host {
      display: flex;
    }
    .card {
      flex: 1;
      overflow: hidden;
    }
    .banner {
      position: relative;
      height: 220px;
      padding: 24px 28px;
      /* Terre cuite du thème clair dans les deux thèmes : le texte blanc y reste lisible */
      background: #b9461f;
      color: #fff;
    }
    .banner h2 {
      color: #fff;
      font-size: 16px;
    }
    .banner p {
      margin: 2px 0 0;
      font-size: 12.5px;
      color: rgba(255, 255, 255, 0.92);
    }
    .banner .motif-semis {
      position: absolute;
      inset: 0;
      /* S'efface sous le titre et derrière le logo */
      background: linear-gradient(to right, transparent max(35%, 230px), currentColor calc(100% - 140px), transparent calc(100% - 80px));
      opacity: 0.16;
    }
    .banner h2,
    .banner p {
      position: relative;
      max-width: calc(100% - 60px);
    }
    .banner app-brand-symbol {
      position: absolute;
      top: 16px;
      right: 28px;
      color: #fbf3e8;
    }
    .banner .curve {
      position: absolute;
      left: 0;
      bottom: 56px;
      width: 100%;
      height: 80px;
      overflow: visible;
    }
    .area {
      fill: rgba(0, 0, 0, 0.1);
    }
    .line {
      fill: none;
      stroke: rgba(255, 255, 255, 0.9);
      stroke-width: 2.5;
      vector-effect: non-scaling-stroke;
    }
    .under {
      position: absolute;
      left: 0;
      right: 0;
      bottom: 0;
      height: 56px;
      background: rgba(0, 0, 0, 0.1);
    }
    .tiles {
      position: relative;
      margin-top: -56px;
      padding: 0 28px 28px;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 18px;
      flex: 1;
    }
    .tile {
      min-width: 0;
      border-radius: var(--radius);
      /* Fond opaque sous la teinte : les tuiles recouvrent le bandeau, thème sombre compris */
      background: linear-gradient(var(--tint), var(--tint)), var(--surface);
      color: var(--tone);
      padding: 18px;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .tile app-icon {
      margin-bottom: 8px;
    }
    .tile strong {
      font-size: 22px;
      font-weight: 700;
      line-height: 1.25;
      overflow-wrap: anywhere;
    }
    .tile span {
      font-size: 13px;
      font-weight: 600;
    }
    .tile small {
      font-size: 12px;
      color: var(--ink-soft);
    }
    .terra {
      --tint: var(--terra-light);
      --tone: var(--terra-dark);
    }
    .green {
      --tint: var(--green-light);
      --tone: var(--green-dark);
    }
    .yellow {
      --tint: var(--yellow-light);
      --tone: var(--yellow-ink);
    }
    .neutral {
      --tint: var(--gray-200);
      --tone: var(--ink);
    }
  `,
  template: `
    <section class="card flush" aria-label="Chiffres de la période">
      <div class="banner">
        <span class="motif-semis" aria-hidden="true"></span>
        <app-brand-symbol [height]="64" />
        <h2>Activité</h2>
        <p>Courbe : demandes sur {{ days }} j</p>
        @if (curve(); as c) {
          <svg class="curve" viewBox="0 0 300 80" preserveAspectRatio="none" aria-hidden="true">
            <path class="area" [attr.d]="c.area" />
            <path class="line" [attr.d]="c.line" />
          </svg>
          <div class="under"></div>
        }
      </div>
      <div class="tiles">
        <div class="tile terra">
          <app-icon name="file" [size]="26" />
          <strong>{{ kpis().requestsPublished }}</strong>
          <span>Demandes publiées</span>
          <small>dont {{ kpis().requestsWithoutOffer }} sans proposition</small>
        </div>
        <div class="tile green">
          <app-icon name="check-circle" [size]="26" />
          <strong>{{ kpis().missionsCompleted }}</strong>
          <span>Missions terminées</span>
          <small>note moyenne {{ kpis().averageRating | rating }}</small>
        </div>
        <div class="tile yellow">
          <app-icon name="wallet" [size]="26" />
          <strong>{{ kpis().volumePaidFcfa | fcfa }}</strong>
          <span>Volume payé</span>
          <small>espèces, déclaré par les clients</small>
        </div>
        <div class="tile neutral">
          <app-icon name="user-plus" [size]="26" />
          <strong>{{ kpis().newAccounts }}</strong>
          <span>Nouveaux inscrits</span>
          <small>dont {{ kpis().newProviders }} prestataires</small>
        </div>
      </div>
    </section>
  `,
})
export class StatsWidget {
  readonly kpis = input.required<Dashboard['kpis']>();

  protected readonly days = DAYS;
  private readonly requests = signal<number[]>([]);
  protected readonly curve = computed(() => sparkline(this.requests(), 300, 80));

  constructor() {
    // La courbe est décorative : si elle ne charge pas, le graphique « Évolution » affiche déjà l'erreur.
    inject(AdminApi)
      .series(DAYS)
      .then((points) => this.requests.set(points.map((p) => p.requestsPublished)))
      .catch(() => undefined);
  }
}
