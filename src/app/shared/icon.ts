import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * Icônes au trait, dessinées en SVG dans l'app : la CSP n'autorise ni police d'icônes ni fichier externe.
 * Chaque entrée liste les éléments d'un SVG 24×24 (chemins « d », cercles « c:cx,cy,r », rectangles « r:x,y,w,h,rx »).
 */
const ICONS: Record<string, string[]> = {
  dashboard: ['r:3,3,7,9,1.5', 'r:14,3,7,5,1.5', 'r:14,12,7,9,1.5', 'r:3,16,7,5,1.5'],
  shield: ['M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6z', 'm8.8 12 2.3 2.3 4.3-4.6'],
  flag: ['M5 21V4', 'M5 4h11l-2 4 2 4H5'],
  tools: [
    'M14.7 6.3a4 4 0 0 0 5 5L21 13l-1.3 1.3a4 4 0 0 1-5-5z',
    'm14.7 9.3-9.4 9.4a1.6 1.6 0 0 0 2.3 2.3l9.4-9.4',
  ],
  briefcase: ['r:3,7,18,13,2', 'M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2', 'M3 13h18'],
  users: ['c:9,8,3.5', 'M2.5 20a6.5 6.5 0 0 1 13 0', 'M16 4.6a3.5 3.5 0 0 1 0 6.8', 'M18 14a6.5 6.5 0 0 1 3.5 6'],
  user: ['c:12,8,4', 'M4 21a8 8 0 0 1 16 0'],
  file: ['M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z', 'M14 3v5h5', 'M9 13h6', 'M9 17h6'],
  layers: ['m12 3 9 5-9 5-9-5z', 'm3 13 9 5 9-5', 'm3 17 9 5 9-5'],
  team: ['c:12,7,3.5', 'M6 21a6 6 0 0 1 12 0', 'c:4.5,10,2', 'c:19.5,10,2', 'M1 18a4 4 0 0 1 3.5-3.6', 'M23 18a4 4 0 0 0-3.5-3.6'],
  search: ['c:11,11,7', 'm20 20-3.5-3.5'],
  bell: ['M6 9a6 6 0 0 1 12 0c0 6 2.5 8 2.5 8h-17S6 15 6 9', 'M10 20.5a2 2 0 0 0 4 0'],
  menu: ['M4 6h16', 'M4 12h16', 'M4 18h16'],
  'chevron-left': ['m15 18-6-6 6-6'],
  'chevron-right': ['m9 18 6-6-6-6'],
  'chevron-down': ['m6 9 6 6 6-6'],
  'chevrons-left': ['m11 17-5-5 5-5', 'm18 17-5-5 5-5'],
  'arrow-left': ['M19 12H5', 'm12 19-7-7 7-7'],
  'arrow-right': ['M5 12h14', 'm12 5 7 7-7 7'],
  logout: ['M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4', 'm16 17 5-5-5-5', 'M21 12H9'],
  close: ['M18 6 6 18', 'm6 6 12 12'],
  download: ['M12 3v12', 'm7 10 5 5 5-5', 'M5 21h14'],
  plus: ['M12 5v14', 'M5 12h14'],
  edit: ['M12 20h9', 'M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z'],
  check: ['M20 6 9 17l-5-5'],
  'check-circle': ['c:12,12,9', 'm8.5 12 2.5 2.5 4.5-5'],
  clock: ['c:12,12,9', 'M12 7v5l3 2'],
  alert: ['M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0', 'M12 9v4', 'M12 17h.01'],
  info: ['c:12,12,9', 'M12 16v-4', 'M12 8h.01'],
  star: ['m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2-5.5-2.9-5.5 2.9 1-6.2L3 9.6l6.2-.9z'],
  wallet: ['M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-3', 'M21 11h-5a2 2 0 0 0 0 4h5z', 'M3 7h16'],
  'user-plus': ['c:9,8,4', 'M2 21a7 7 0 0 1 14 0', 'M19 8v6', 'M16 11h6'],
  copy: ['r:9,9,12,12,2', 'M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1'],
  phone: ['M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2'],
  pin: ['M12 21s-7-6.3-7-12a7 7 0 0 1 14 0c0 5.7-7 12-7 12', 'c:12,9,2.5'],
  calendar: ['r:3,4,18,17,2', 'M16 2v4', 'M8 2v4', 'M3 10h18'],
  eye: ['M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12', 'c:12,12,3'],
  'eye-off': ['M9.9 4.2A10 10 0 0 1 12 4c6.5 0 10 8 10 8a17 17 0 0 1-2.2 3.2', 'M6.6 6.6A17 17 0 0 0 2 12s3.5 8 10 8a9.7 9.7 0 0 0 5.4-1.6', 'M2 2l20 20', 'M9.9 9.9a3 3 0 0 0 4.2 4.2'],
  message: ['M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z'],
  note: ['M15 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9z', 'M15 3v6h6', 'M8 13h8', 'M8 17h5'],
  lock: ['r:4,11,16,10,2', 'M8 11V7a4 4 0 0 1 8 0v4'],
  key: ['c:7.5,15.5,4.5', 'm10.7 12.3 9.3-9.3', 'm17 6 3 3', 'm15 8 2 2'],
  ban: ['c:12,12,9', 'm5.6 5.6 12.8 12.8'],
  refresh: ['M21 12a9 9 0 1 1-2.6-6.4', 'M21 3v6h-6'],
  history: ['M3 12a9 9 0 1 0 2.6-6.4L3 8', 'M3 3v5h5', 'M12 7v5l3 2'],
  image: ['r:3,3,18,18,2', 'c:8.5,8.5,1.5', 'm21 15-5-5L5 21'],
  external: ['M15 3h6v6', 'M10 14 21 3', 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6'],
  sparkle: ['M12 3v4', 'M12 17v4', 'M3 12h4', 'M17 12h4', 'm5.6 5.6 2.8 2.8', 'm15.6 15.6 2.8 2.8', 'm5.6 18.4 2.8-2.8', 'm15.6 8.4 2.8-2.8'],
  help: ['c:12,12,9', 'M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3', 'M12 17h.01'],
  inbox: ['M22 12h-6l-2 3h-4l-2-3H2', 'M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.7 1.1'],
  trend: ['m22 7-8.5 8.5-5-5L2 17', 'M16 7h6v6'],
};

type Shape = { kind: 'path'; d: string } | { kind: 'circle'; cx: number; cy: number; r: number } | {
  kind: 'rect'; x: number; y: number; w: number; h: number; rx: number;
};

function parse(spec: string): Shape {
  if (spec.startsWith('c:')) {
    const [cx, cy, r] = spec.slice(2).split(',').map(Number);
    return { kind: 'circle', cx, cy, r };
  }
  if (spec.startsWith('r:')) {
    const [x, y, w, h, rx] = spec.slice(2).split(',').map(Number);
    return { kind: 'rect', x, y, w, h, rx: rx ?? 0 };
  }
  return { kind: 'path', d: spec };
}

/** Icône décorative : le texte voisin porte le sens (aria-hidden). */
@Component({
  selector: 'app-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" [attr.fill]="fill()" stroke="currentColor"
      [attr.width]="size()" [attr.height]="size()" [attr.stroke-width]="stroke()" stroke-linecap="round"
      stroke-linejoin="round" aria-hidden="true" focusable="false">
      @for (s of shapes(); track $index) {
        @switch (s.kind) {
          @case ('circle') { <svg:circle [attr.cx]="$any(s).cx" [attr.cy]="$any(s).cy" [attr.r]="$any(s).r" /> }
          @case ('rect') {
            <svg:rect [attr.x]="$any(s).x" [attr.y]="$any(s).y" [attr.width]="$any(s).w" [attr.height]="$any(s).h"
              [attr.rx]="$any(s).rx" />
          }
          @default { <svg:path [attr.d]="$any(s).d" /> }
        }
      }
    </svg>
  `,
})
export class Icon {
  readonly name = input.required<string>();
  readonly size = input(18);
  readonly stroke = input(1.8);
  readonly fill = input('none');

  protected readonly shapes = computed(() => (ICONS[this.name()] ?? []).map(parse));
}
