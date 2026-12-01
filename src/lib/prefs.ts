export type Lang = 'sr' | 'de';
export type Theme = 'light' | 'dark';

const LANG_KEY = 'electro.lang';
const THEME_KEY = 'electro.theme';

function isLang(v: unknown): v is Lang {
  return v === 'sr' || v === 'de';
}

function isTheme(v: unknown): v is Theme {
  return v === 'light' || v === 'dark';
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // storage unavailable (private mode); the choice lasts for this page only
  }
}

/** Query params (?lang=de&theme=dark) win over localStorage and are saved, so tests and links can set them. */
export function initialPrefs(): { lang: Lang; theme: Theme } {
  const params = new URLSearchParams(window.location.search);
  const qLang = params.get('lang');
  const qTheme = params.get('theme');
  if (isLang(qLang)) write(LANG_KEY, qLang);
  if (isTheme(qTheme)) write(THEME_KEY, qTheme);

  const storedLang = read(LANG_KEY);
  const storedTheme = read(THEME_KEY);
  const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  return {
    lang: isLang(storedLang) ? storedLang : 'sr',
    theme: isTheme(storedTheme) ? storedTheme : prefersDark ? 'dark' : 'light',
  };
}

export function saveLang(lang: Lang): void {
  write(LANG_KEY, lang);
}

export function saveTheme(theme: Theme): void {
  write(THEME_KEY, theme);
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
}

export function applyLang(lang: Lang): void {
  document.documentElement.lang = lang === 'sr' ? 'sr-Cyrl' : 'de';
}
