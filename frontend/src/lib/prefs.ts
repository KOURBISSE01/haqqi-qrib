import { dirOf, type UiLanguage } from './i18n';

export type Theme = 'light' | 'dark';
export type TextSize = 'normal' | 'large';
export type { UiLanguage };

const THEME_KEY = 'haqqi.theme';
const LANG_KEY = 'haqqi.lang';
const TEXT_SIZE_KEY = 'haqqi.textsize';
const NOTIFY_KEY = 'haqqi.notify';
const VALID_LANGUAGES: UiLanguage[] = ['fr', 'ar', 'en', 'zgh'];

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Stockage indisponible : la préférence reste en mémoire pour la session.
  }
}

export function getTheme(): Theme {
  const stored = read(THEME_KEY);
  if (stored === 'light' || stored === 'dark') return stored;
  return 'light';
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#07120E' : '#087A52');
  write(THEME_KEY, theme);
}

export function getLanguage(): UiLanguage {
  const stored = read(LANG_KEY);
  return stored && (VALID_LANGUAGES as string[]).includes(stored) ? stored as UiLanguage : 'ar';
}

export function saveLanguage(language: UiLanguage) {
  document.documentElement.lang = language;
  document.documentElement.dir = dirOf(language);
  write(LANG_KEY, language);
}

export function getTextSize(): TextSize {
  return read(TEXT_SIZE_KEY) === 'large' ? 'large' : 'normal';
}

export function applyTextSize(size: TextSize) {
  if (size === 'large') document.documentElement.dataset.textsize = 'large';
  else delete document.documentElement.dataset.textsize;
  write(TEXT_SIZE_KEY, size);
}

export function getNotify(): boolean {
  return read(NOTIFY_KEY) === '1';
}

export function saveNotify(enabled: boolean) {
  write(NOTIFY_KEY, enabled ? '1' : '0');
}
