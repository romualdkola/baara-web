import { DestroyRef, Directive, inject, Injectable, signal, TemplateRef } from '@angular/core';

/** Actions de la page ouverte, affichées par le cadre dans la barre d'outils, à droite du titre. */
@Injectable({ providedIn: 'root' })
export class ToolbarService {
  private readonly current = signal<TemplateRef<unknown> | null>(null);
  readonly actions = this.current.asReadonly();

  show(template: TemplateRef<unknown>): void {
    this.current.set(template);
  }

  /** Une page qui se ferme ne retire que ses propres actions : la suivante a pu déjà poser les siennes. */
  clear(template: TemplateRef<unknown>): void {
    if (this.current() === template) this.current.set(null);
  }
}

/** `<ng-template appToolbar>…boutons…</ng-template>` : place les boutons de la page dans la barre d'outils. */
@Directive({ selector: 'ng-template[appToolbar]' })
export class ToolbarActions {
  constructor() {
    const toolbar = inject(ToolbarService);
    const template = inject<TemplateRef<unknown>>(TemplateRef);
    toolbar.show(template);
    inject(DestroyRef).onDestroy(() => toolbar.clear(template));
  }
}
