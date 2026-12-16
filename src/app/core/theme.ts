import { effect, Injectable, signal } from '@angular/core';

export type ThemeMode = 'light' | 'dark' | 'system';

const KEY = 'baara.theme';

/**
 * Thème clair, sombre ou celui du système, mémorisé dans le navigateur. Le thème appliqué est posé sur
 * <html data-theme="…"> ; les couleurs sombres sont dans styles.scss.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly media = window.matchMedia('(prefers-color-scheme: dark)');
  private readonly systemDark = signal(this.media.matches);

  readonly mode = signal<ThemeMode>(this.read());

  constructor() {
    this.media.addEventListener('change', (e) => this.systemDark.set(e.matches));
    effect(() => {
      const mode = this.mode();
      const dark = mode === 'dark' || (mode === 'system' && this.systemDark());
      document.documentElement.dataset['theme'] = dark ? 'dark' : 'light';
      document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
      localStorage.setItem(KEY, mode);
    });
  }

  set(mode: ThemeMode): void {
    this.mode.set(mode);
  }

  private read(): ThemeMode {
    const saved = localStorage.getItem(KEY);
    return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'light';
  }
}
