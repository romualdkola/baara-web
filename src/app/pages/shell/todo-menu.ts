import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Icon } from '../../shared/icon';
import { TodoCounts } from './nav';

/**
 * Cloche de la barre du haut : ce qui attend l'équipe (dossiers, signalements, demandes d'aide, paiements), avec un
 * lien vers chaque file. Le cadre décide quel menu est ouvert : un seul à la fois.
 */
@Component({
  selector: 'app-todo-menu',
  imports: [RouterLink, Icon],
  styleUrl: './todo-menu.scss',
  template: `
    <div class="drop">
      <button type="button" class="btn icon ghost bell" aria-label="Choses à traiter" [attr.aria-expanded]="open()"
        (click)="toggled.emit($event)">
        <app-icon name="bell" [size]="20" />
        @if (total()) {
          <span class="dot" aria-hidden="true"></span>
        }
      </button>
      @if (open()) {
        <div class="dropdown todo-menu" role="menu">
          <div class="dropdown-head">
            <strong>À traiter</strong>
            <span class="pill terra-soft">{{ total() }}</span>
          </div>
          <a class="dropdown-item" routerLink="/verifications" role="menuitem" (click)="closed.emit()">
            <span class="avatar"><app-icon name="shield" [size]="18" /></span>
            <span class="grow"><strong>{{ counts().pending }} dossier{{ counts().pending > 1 ? 's' : '' }} à vérifier</strong>
              <small class="muted">Réponse attendue sous 48 h</small></span>
          </a>
          <a class="dropdown-item" routerLink="/reports" role="menuitem" (click)="closed.emit()">
            <span class="avatar terra"><app-icon name="flag" [size]="18" /></span>
            <span class="grow"><strong>{{ counts().reports }} signalement{{ counts().reports > 1 ? 's' : '' }} ouvert{{ counts().reports > 1 ? 's' : '' }}</strong>
              <small class="muted">Les plus anciens en premier</small></span>
          </a>
          <a class="dropdown-item" routerLink="/support" role="menuitem" (click)="closed.emit()">
            <span class="avatar green"><app-icon name="help" [size]="18" /></span>
            <span class="grow"><strong>{{ counts().support }} demande{{ counts().support > 1 ? 's' : '' }} d’aide à répondre</strong>
              <small class="muted">L’utilisateur est prévenu de chaque réponse</small></span>
          </a>
          <a class="dropdown-item" routerLink="/payments" role="menuitem" (click)="closed.emit()">
            <span class="avatar green"><app-icon name="wallet" [size]="18" /></span>
            <span class="grow"><strong>{{ counts().payments }} paiement{{ counts().payments > 1 ? 's' : '' }} à vérifier</strong>
              <small class="muted">L’artisan attend l’activation de son plan</small></span>
          </a>
        </div>
      }
    </div>
  `,
})
export class TodoMenu {
  readonly counts = input.required<TodoCounts>();
  readonly open = input(false);

  /** Clic sur la cloche ; l'événement est transmis pour que le cadre l'empêche de refermer le menu aussitôt. */
  readonly toggled = output<Event>();
  /** Un lien du menu a été suivi. */
  readonly closed = output<void>();

  protected readonly total = computed(() => Object.values(this.counts()).reduce((sum, n) => sum + n, 0));
}
