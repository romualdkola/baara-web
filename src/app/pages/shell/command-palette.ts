import { afterNextRender, Component, computed, effect, ElementRef, inject, output, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';

import { AdminApi } from '../../core/admin-api';
import { AuthService } from '../../core/auth';
import { initials, phone } from '../../shared/format';
import { Icon } from '../../shared/icon';
import { badge } from '../../shared/labels';
import { fold, NAV } from './nav';

interface Hit {
  group: string;
  label: string;
  sub?: string;
  icon?: string;
  initials?: string;
  link: string[];
  query?: Record<string, string | number>;
}

const PER_GROUP = 5;

/**
 * Palette d'accès rapide (⌘K / Ctrl+K) : les écrans du menu, puis, dès deux caractères, les prestataires,
 * clients et demandes qui correspondent (mêmes recherches que les listes). Flèches pour choisir, Entrée pour ouvrir.
 */
@Component({
  selector: 'app-command-palette',
  imports: [Icon],
  styleUrl: './command-palette.scss',
  template: `
    <div class="dialog-backdrop palette-backdrop" tabindex="-1" (click)="backdrop($event)" (keydown.escape)="closed.emit()">
      <div class="palette" role="dialog" aria-modal="true" aria-label="Accès rapide">
        <div class="palette-input">
          <app-icon name="search" [size]="19" />
          <input #field type="text" role="combobox" aria-expanded="true" aria-controls="palette-list" autocomplete="off"
            [attr.aria-activedescendant]="hits().length ? 'hit-' + active() : null"
            placeholder="Écran, prestataire, client, demande (BA-0412)…"
            [value]="q()" (input)="q.set(field.value)" (keydown)="key($event)" />
          <kbd>Échap</kbd>
        </div>
        <div class="palette-list" id="palette-list" role="listbox" aria-label="Résultats">
          @for (h of hits(); track $index; let i = $index) {
            @if (i === 0 || hits()[i - 1].group !== h.group) {
              <div class="group" role="presentation">{{ h.group }}</div>
            }
            <button type="button" class="hit" role="option" [id]="'hit-' + i" [class.on]="i === active()"
              [attr.aria-selected]="i === active()" (mouseenter)="active.set(i)" (click)="go(h)">
              @if (h.icon) {
                <span class="hit-icon"><app-icon [name]="h.icon" [size]="17" /></span>
              } @else {
                <span class="avatar">{{ h.initials }}</span>
              }
              <span class="hit-text">
                <strong>{{ h.label }}</strong>
                @if (h.sub) { <small>{{ h.sub }}</small> }
              </span>
              <app-icon class="enter" name="arrow-right" [size]="15" />
            </button>
          } @empty {
            <div class="none">{{ searching() ? 'Recherche…' : 'Aucun résultat pour « ' + q() + ' ».' }}</div>
          }
          @if (searching() && hits().length) {
            <div class="none small">Recherche dans les comptes et les demandes…</div>
          }
        </div>
        <div class="palette-foot">
          <span><kbd>↑</kbd><kbd>↓</kbd> choisir</span>
          <span><kbd>Entrée</kbd> ouvrir</span>
          <span class="spacer"></span>
          <span>Recherche dans les comptes dès 2 caractères</span>
        </div>
      </div>
    </div>
  `,
})
export class CommandPalette {
  private readonly api = inject(AdminApi);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>('field');

  readonly closed = output<void>();

  protected readonly q = signal('');
  protected readonly active = signal(0);
  protected readonly searching = signal(false);
  private readonly found = signal<Hit[]>([]);

  private readonly pages = computed<Hit[]>(() => {
    const words = fold(this.q().trim()).split(/\s+/).filter(Boolean);
    return NAV.flatMap((s) =>
      s.items
        .filter((i) => {
          if (i.right && !this.auth.can(i.right)) return false;
          const text = fold(`${i.label} ${s.title} ${i.keywords ?? ''}`);
          return words.every((w) => text.includes(w));
        })
        .map((i) => ({ group: 'Écrans', label: i.label, sub: s.title, icon: i.icon, link: [i.path] })),
    );
  });

  protected readonly hits = computed(() => [...this.pages(), ...this.found()]);

  constructor() {
    afterNextRender(() => this.field().nativeElement.focus());
    effect(() => {
      this.hits();
      this.active.set(0);
    });
    // Recherche dans les données, un quart de seconde après la dernière frappe ; une réponse périmée est ignorée
    let latest = 0;
    effect((onCleanup) => {
      const q = this.q().trim();
      if (q.length < 2) {
        this.found.set([]);
        this.searching.set(false);
        return;
      }
      this.searching.set(true);
      const id = ++latest;
      const timer = setTimeout(async () => {
        const hits = await this.search(q);
        if (id === latest) {
          this.found.set(hits);
          this.searching.set(false);
        }
      }, 250);
      onCleanup(() => clearTimeout(timer));
    });
  }

  protected key(event: KeyboardEvent): void {
    const n = this.hits().length;
    if (event.key === 'ArrowDown' && n) {
      event.preventDefault();
      this.active.set((this.active() + 1) % n);
      this.scrollActive();
    } else if (event.key === 'ArrowUp' && n) {
      event.preventDefault();
      this.active.set((this.active() - 1 + n) % n);
      this.scrollActive();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const hit = this.hits()[this.active()];
      if (hit) this.go(hit);
    }
  }

  /** Un clic sur le fond ferme la palette ; un clic dans la palette atteint l'un de ses enfants. */
  protected backdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) this.closed.emit();
  }

  protected go(hit: Hit): void {
    this.closed.emit();
    this.router.navigate(hit.link, hit.query ? { queryParams: hit.query } : {});
  }

  private scrollActive(): void {
    queueMicrotask(() => document.getElementById('hit-' + this.active())?.scrollIntoView({ block: 'nearest' }));
  }

  private async search(q: string): Promise<Hit[]> {
    // Une recherche qui échoue ne prive pas des résultats des deux autres
    const [providers, clients, requests] = await Promise.all([
      this.api.providers({ q }).catch(() => []),
      this.api.clients({ q }).catch(() => []),
      this.api.requests({ q }).catch(() => []),
    ]);
    return [
      ...providers.slice(0, PER_GROUP).map((p) => ({
        group: 'Prestataires',
        label: p.businessName,
        sub: [p.fullName, phone(p.phone), badge('provider', p.status).label].filter(Boolean).join(' · '),
        initials: initials(p.businessName),
        link: ['/providers', String(p.businessId)],
      })),
      ...clients.slice(0, PER_GROUP).map((c) => ({
        group: 'Clients',
        label: c.fullName || 'Sans nom',
        sub: [phone(c.phone), badge('account', c.status).label].join(' · '),
        initials: initials(c.fullName),
        link: ['/clients'],
        query: { id: c.id },
      })),
      ...requests.slice(0, PER_GROUP).map((r) => ({
        group: 'Demandes',
        label: `${r.ref} · ${r.title}`,
        sub: [r.trade, r.district, r.clientName, badge('request', r.status).label].filter(Boolean).join(' · '),
        icon: 'file',
        link: ['/requests', String(r.id)],
      })),
    ];
  }
}
