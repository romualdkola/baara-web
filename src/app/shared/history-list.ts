import { Component, input } from '@angular/core';

import { AuditEntry } from '../core/models';
import { DayTimePipe } from './format';
import { ActionPipe } from './labels';
import { Icon } from './icon';

/** Historique des actions de l'équipe sur un compte ou un dossier (journal d'audit). */
@Component({
  selector: 'app-history-list',
  imports: [ActionPipe, DayTimePipe, Icon],
  styles: `
    .timeline {
      display: flex;
      flex-direction: column;
    }
    .item {
      position: relative;
      display: flex;
      gap: 14px;
      align-items: flex-start;
      padding: 12px 0;
    }
    .item:not(:last-child)::before {
      content: '';
      position: absolute;
      left: 16px;
      top: 46px;
      bottom: -10px;
      border-left: 1px dashed var(--gray-300);
    }
    .dot {
      width: 33px;
      height: 33px;
      flex: none;
      border-radius: 50%;
      background: var(--gray-200);
      color: var(--muted);
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .grow {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding-top: 6px;
    }
    .grow strong {
      font-weight: 600;
    }
    .when {
      padding-top: 6px;
      white-space: nowrap;
    }
  `,
  template: `
    <div class="timeline">
      @for (h of entries(); track h.id) {
        <div class="item">
          <span class="dot" aria-hidden="true"><app-icon name="history" [size]="15" /></span>
          <span class="grow">
            <strong>{{ h.action | action }}</strong>
            <span class="small muted">
              {{ h.staffName ? 'par ' + h.staffName : 'automatique' }}@if (h.note) { · {{ h.note }} }
            </span>
          </span>
          <span class="small muted when">{{ h.createdAt | dayTime }}</span>
        </div>
      } @empty {
        <p class="muted" style="margin: 0; padding: 12px 0">Aucune action de l’équipe pour l’instant.</p>
      }
    </div>
  `,
})
export class HistoryList {
  readonly entries = input.required<AuditEntry[]>();
}
