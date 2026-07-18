import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './en.json';
import tr from './tr.json';

/**
 * Best-effort device language detection. We try to read expo-localization
 * via a dynamic require so the module doesn't crash if that package isn't
 * installed (it's optional — defaults to English when missing).
 */
function detectInitialLanguage() {
  try {
    // eslint-disable-next-line global-require
    const ExpoLocalization = require('expo-localization');
    const getLocales =
      ExpoLocalization && (ExpoLocalization.getLocales || ExpoLocalization.default?.getLocales);
    if (typeof getLocales === 'function') {
      const locales = getLocales();
      if (Array.isArray(locales) && locales.length > 0) {
        const code = (locales[0].languageCode || '').toLowerCase();
        if (code === 'tr') return 'tr';
      }
    }
  } catch (_e) {
    // expo-localization not present — fall through
  }
  return 'en';
}

i18n
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      tr: { translation: tr },
    },
    lng: detectInitialLanguage(),
    fallbackLng: 'en',
    interpolation: { escapeValue: false },
    compatibilityJSON: 'v3',
  });

export default i18n;
