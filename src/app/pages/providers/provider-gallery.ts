import { Component, effect, inject, input, output, signal } from '@angular/core';

import { AdminApi } from '../../core/admin-api';
import { AuthService, errorMessage } from '../../core/auth';
import { GalleryPhoto } from '../../core/models';
import { DayPipe } from '../../shared/format';
import { Icon } from '../../shared/icon';
import { ReasonDialog } from '../../shared/reason-dialog';

/** Photos que les clients voient sur la fiche d'un artisan ; la modération peut en retirer une, avec un motif. */
@Component({
  selector: 'app-provider-gallery',
  imports: [DayPipe, Icon, ReasonDialog],
  styles: `
    .photos {
      display: grid;
      gap: 16px;
      grid-template-columns: repeat(auto-fill, minmax(min(200px, 100%), 1fr));
      padding: 16px 0;
    }
    figure {
      margin: 0;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .frame {
      aspect-ratio: 4 / 3;
      border-radius: 10px;
      background: var(--gray-100);
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      width: 100%;
      padding: 0;
      border: 0;
      color: var(--muted);
    }
    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    figcaption {
      display: flex;
      flex-direction: column;
      gap: 2px;
      overflow-wrap: anywhere;
    }
  `,
  template: `
    @if (error()) {
      <div class="notice terra" role="alert">{{ error() }}</div>
    }
    @if (photos(); as list) {
      <div class="photos">
        @for (p of list; track p.id) {
          <figure>
            @if (urls()[p.documentId]; as url) {
              <button type="button" class="frame" [attr.aria-label]="'Ouvrir la photo : ' + (p.caption || p.trade)" (click)="open(p)">
                <img [src]="url" [alt]="p.caption || 'Réalisation, ' + p.trade" loading="lazy" (error)="broken(p)" />
              </button>
            } @else {
              <span class="frame"><app-icon name="image" [size]="28" /></span>
            }
            <figcaption>
              <strong class="small">{{ p.caption || 'Sans légende' }}</strong>
              <span class="small muted">{{ p.trade }} · {{ p.createdAt | day }}{{ p.visible ? '' : ' · métier retiré, non visible' }}</span>
            </figcaption>
            @if (auth.can('moderate')) {
              <button type="button" class="btn small light-terra" (click)="removing.set(p)">
                <app-icon name="ban" [size]="15" /> Retirer
              </button>
            }
          </figure>
        } @empty {
          <p class="muted" style="margin: 0">Aucune photo dans la galerie.</p>
        }
      </div>
    }
    @if (removing(); as p) {
      <app-reason-dialog title="Retirer la photo" confirmLabel="Retirer" [maxLength]="300" [presets]="reasons" [busy]="busy()"
        message="La photo disparaît tout de suite de l’app. L’artisan est prévenu et reçoit le motif."
        (cancelled)="removing.set(null)" (confirmed)="remove(p, $event)" />
    }
  `,
})
export class ProviderGallery {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(AdminApi);

  readonly businessId = input.required<number>();
  readonly changed = output<void>();

  protected readonly reasons = ['Coordonnées affichées', 'Photo inappropriée', 'Photo d’un autre artisan', 'Sans rapport avec le métier'];
  protected readonly photos = signal<GalleryPhoto[] | null>(null);
  protected readonly urls = signal<Record<number, string>>({});
  protected readonly removing = signal<GalleryPhoto | null>(null);
  private retried: ReadonlySet<number> = new Set();
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  constructor() {
    effect(() => {
      const id = this.businessId();
      this.photos.set(null);
      this.removing.set(null);
      void this.load(id);
    });
  }

  // Le lien d'une vignette ne vaut que quelques minutes : l'agrandissement en demande un neuf
  protected async open(photo: GalleryPhoto): Promise<void> {
    try {
      window.open(await this.api.documentUrl(photo.documentId), '_blank', 'noopener');
    } catch (e) {
      this.error.set(errorMessage(e));
    }
  }

  protected async remove(photo: GalleryPhoto, reason: string): Promise<void> {
    this.busy.set(true);
    try {
      this.photos.set(await this.api.removeGalleryPhoto(this.businessId(), photo.id, reason));
      this.error.set(null);
      this.changed.emit();
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.removing.set(null);
      this.busy.set(false);
    }
  }

  /** Lien signé expiré avant l'affichage : on en redemande un, une seule fois par photo. */
  protected async broken(photo: GalleryPhoto): Promise<void> {
    const doc = photo.documentId;
    this.urls.update(({ [doc]: _, ...others }) => others);
    if (this.retried.has(doc)) return;
    this.retried = new Set([...this.retried, doc]);
    const url = await this.api.documentUrl(doc).catch(() => null);
    if (url) this.urls.update((u) => ({ ...u, [doc]: url }));
  }

  private async load(businessId: number): Promise<void> {
    try {
      const photos = await this.api.gallery(businessId);
      if (businessId !== this.businessId()) return;
      this.photos.set(photos);
      this.error.set(null);
      const links = await Promise.allSettled(photos.map((p) => this.api.documentUrl(p.documentId)));
      this.urls.set(Object.fromEntries(links.flatMap((l, i) => (l.status === 'fulfilled' ? [[photos[i].documentId, l.value]] : []))));
    } catch (e) {
      this.error.set(errorMessage(e));
    }
  }
}
