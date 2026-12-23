import { afterNextRender, Component, computed, ElementRef, inject, Injector, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { AdminApi } from '../../core/admin-api';
import { AuthService, errorMessage } from '../../core/auth';
import { AdminCity, AdminCountry } from '../../core/models';
import { Icon } from '../../shared/icon';
import { fold } from '../shell/nav';

/** Pays et villes dont le nom contient la recherche ; un pays trouvé par son nom garde toutes ses villes. */
export function filterCountries(countries: AdminCountry[], q: string): AdminCountry[] {
  const text = fold(q.trim());
  if (!text) return countries;
  return countries
    .map((c) => (fold(c.name).includes(text) ? c : { ...c, cities: c.cities.filter((v) => fold(v.name).includes(text)) }))
    .filter((c) => c.cities.length || fold(c.name).includes(text));
}

/**
 * Pays et villes proposés dans l'app quand un client publie une demande. Masquer une ville ou un pays la retire des choix ;
 * les demandes déjà publiées gardent leur ville. Seul le super admin modifie la liste.
 */
@Component({
  selector: 'app-cities',
  imports: [FormsModule, Icon],
  styleUrls: ['../trades/trades.scss', './cities.scss'],
  template: `
    <div class="page">
      <p class="page-intro">
        Les pays et villes proposés dans l’app pour publier une demande. L’app ne propose un pays que s’il a au moins une ville affichée.
        « Inscriptions » règle les pays dont le numéro permet de créer un compte ; les comptes existants se connectent toujours.
      </p>
      @if (error()) {
        <div class="notice terra" role="alert">{{ error() }}</div>
      }
      <div class="row">
        <input class="search" type="search" placeholder="Pays ou ville" aria-label="Rechercher un pays ou une ville"
          [ngModel]="q()" (ngModelChange)="q.set($event)" />
      </div>

      @for (c of shown(); track c.id) {
        <section class="card flush">
          <div class="card-header">
            <div class="card-title">
              <h2 class="country-name">
                <img [src]="'drapeaux/' + c.code.toLowerCase() + '.svg'" alt="" width="24" height="16" /> {{ c.name }}
              </h2>
              <span class="muted">{{ c.dialCode ? c.dialCode + ' · ' : '' }}{{ c.cities.length }} ville{{ c.cities.length > 1 ? 's' : '' }}</span>
            </div>
            <div class="card-toolbar">
              @if (!c.active) {
                <span class="pill">Masqué dans l’app</span>
              }
              @if (canEdit()) {
                <button type="button" class="btn small light" (click)="startAdd(c)">
                  <app-icon name="plus" [size]="15" /> Ajouter une ville
                </button>
                @if (c.dialCode) {
                  <span class="switch-label">Inscriptions
                    <button type="button" class="switch" role="switch" [attr.aria-checked]="c.signupOpen" [disabled]="busy()"
                      [attr.aria-label]="'Inscriptions ouvertes : ' + c.name" (click)="toggleSignup(c)"><span></span></button>
                  </span>
                }
                <span class="switch-label">Demandes
                  <button type="button" class="switch" role="switch" [attr.aria-checked]="c.active" [disabled]="busy()"
                    [attr.aria-label]="c.name + ' visible dans l’app'" (click)="toggleCountry(c)"><span></span></button>
                </span>
              } @else if (!c.signupOpen) {
                <span class="pill">Inscriptions fermées</span>
              }
            </div>
          </div>
          <div class="card-body">
            @if (addingTo() === c.id) {
              <form class="row add-row" (ngSubmit)="add(c)">
                <label class="field grow">Nouvelle ville
                  <input name="name" required maxlength="80" [(ngModel)]="newName" />
                </label>
                <button type="button" class="btn light" (click)="addingTo.set(null)">Annuler</button>
                <button type="submit" class="btn green" [disabled]="busy() || !newName.trim()">Ajouter</button>
              </form>
            }
            <div class="trades">
              @for (v of c.cities; track v.id) {
                <div class="trade" [class.off]="!v.active || !c.active">
                  @if (editingId() === v.id) {
                    <input class="grow" maxlength="80" [attr.aria-label]="'Nouveau nom de ' + v.name" [(ngModel)]="editName"
                      (keydown.enter)="rename(v)" (keydown.escape)="endRename(v)" />
                    <button type="button" class="btn small icon green" aria-label="Valider le nom" (click)="rename(v)">
                      <app-icon name="check" [size]="16" />
                    </button>
                  } @else {
                    <span class="avatar green"><app-icon name="pin" [size]="18" /></span>
                    <span class="grow">
                      <strong>{{ v.name }}</strong>
                      <span class="small muted">{{ v.requestCount }} demande{{ v.requestCount > 1 ? 's' : '' }}</span>
                    </span>
                    @if (canEdit()) {
                      <button type="button" [id]="'rename-' + v.id" class="btn small icon ghost" title="Renommer" [attr.aria-label]="'Renommer ' + v.name"
                        (click)="startRename(v)"><app-icon name="edit" [size]="16" /></button>
                      <button type="button" class="switch" role="switch" [attr.aria-checked]="v.active" [disabled]="busy()"
                        [attr.aria-label]="v.name + ' visible dans l’app'" (click)="toggle(v)"><span></span></button>
                    } @else if (!v.active) {
                      <span class="pill">Masquée</span>
                    }
                  }
                </div>
              } @empty {
                <p class="muted" style="margin: 0">Aucune ville : ce pays n’est pas proposé dans l’app.</p>
              }
            </div>
          </div>
        </section>
      } @empty {
        @if (!busy() && !error()) {
          <p class="muted">Aucun pays ni ville ne correspond.</p>
        }
      }
    </div>
  `,
})
export class CitiesPage {
  private readonly api = inject(AdminApi);
  private readonly auth = inject(AuthService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  protected readonly canEdit = computed(() => this.auth.can('admin'));
  protected readonly countries = signal<AdminCountry[]>([]);
  protected readonly q = signal('');
  protected readonly shown = computed(() => filterCountries(this.countries(), this.q()));
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly addingTo = signal<number | null>(null);
  protected readonly editingId = signal<number | null>(null);
  protected newName = '';
  protected editName = '';

  constructor() {
    void this.run(() => this.api.adminCountries());
  }

  protected startAdd(c: AdminCountry): void {
    this.newName = '';
    this.addingTo.set(c.id);
    this.focus('input[name="name"]');
  }

  protected async add(c: AdminCountry): Promise<void> {
    if (await this.run(() => this.api.addCity(c.id, this.newName.trim()))) this.addingTo.set(null);
  }

  protected startRename(v: AdminCity): void {
    this.editName = v.name;
    this.editingId.set(v.id);
    this.focus('.trade input');
  }

  protected async rename(v: AdminCity): Promise<void> {
    const name = this.editName.trim();
    if (!name || name === v.name) {
      this.endRename(v);
      return;
    }
    if (await this.run(() => this.api.updateCity(v.id, { name }))) this.endRename(v);
  }

  protected endRename(v: AdminCity): void {
    this.editingId.set(null);
    this.focus(`#rename-${v.id}`);
  }

  // Le clavier suit le champ qui s'ouvre, puis revient au bouton
  private focus(selector: string): void {
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(selector)?.focus(), { injector: this.injector });
  }

  protected toggle(v: AdminCity): Promise<boolean> {
    return this.run(() => this.api.updateCity(v.id, { active: !v.active }));
  }

  protected toggleCountry(c: AdminCountry): Promise<boolean> {
    return this.run(() => this.api.updateCountry(c.id, { active: !c.active }));
  }

  protected toggleSignup(c: AdminCountry): Promise<boolean> {
    return this.run(() => this.api.updateCountry(c.id, { signupOpen: !c.signupOpen }));
  }

  /** Chaque appel renvoie la liste à jour ; vrai s'il a réussi. */
  private async run(action: () => Promise<AdminCountry[]>): Promise<boolean> {
    if (this.busy()) return false;
    this.busy.set(true);
    this.error.set(null);
    try {
      this.countries.set(await action());
      return true;
    } catch (e) {
      this.error.set(errorMessage(e));
      return false;
    } finally {
      this.busy.set(false);
    }
  }
}
