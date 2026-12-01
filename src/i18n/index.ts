import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { sr } from './sr';
import { de } from './de';
import type { Lang } from '../prefs';

export function initI18n(lang: Lang) {
  return i18n.use(initReactI18next).init({
    resources: { sr: { translation: sr }, de: { translation: de } },
    lng: lang,
    fallbackLng: 'sr',
    interpolation: { escapeValue: false },
  });
}

export default i18n;
