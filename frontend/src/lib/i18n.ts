export type UiLanguage = 'fr' | 'ar' | 'en' | 'zgh';

/** Textes localisés renvoyés par l'API : toujours au moins fr/ar, en/zgh quand traduits. */
export type LocalizedText = Partial<Record<UiLanguage, string>> & { fr: string; ar: string };

export const LANGUAGES: { code: UiLanguage; label: string; native: string; dir: 'ltr' | 'rtl'; speech: string }[] = [
  { code: 'ar', label: 'العربية', native: 'العربية', dir: 'rtl', speech: 'ar-MA' },
  { code: 'fr', label: 'Français', native: 'Français', dir: 'ltr', speech: 'fr-FR' },
  { code: 'en', label: 'English', native: 'English', dir: 'ltr', speech: 'en-US' },
  { code: 'zgh', label: 'ⵜⴰⵎⴰⵣⵉⵖⵜ', native: 'ⵜⴰⵎⴰⵣⵉⵖⵜ', dir: 'ltr', speech: 'zgh-MA' },
];

export function dirOf(language: UiLanguage): 'ltr' | 'rtl' {
  return language === 'ar' ? 'rtl' : 'ltr';
}

export function speechLocale(language: UiLanguage): string {
  return LANGUAGES.find(item => item.code === language)?.speech ?? 'fr-FR';
}

/** Choisit la variante localisée, avec repli sur le français puis l'arabe. */
export function localized(value: LocalizedText | Record<string, string> | undefined, language: UiLanguage): string {
  if (!value) return '';
  const exact = value[language];
  if (typeof exact === 'string' && exact !== '') return exact;
  return value.fr ?? value.ar ?? '';
}
