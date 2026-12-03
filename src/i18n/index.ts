import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import smartInboxEn from './locales/en/smartInbox.json';

const defaultLocale = import.meta.env.VITE_DEFAULT_LOCALE || 'en';

void i18n.use(initReactI18next).init({
  resources: {
    en: {
      smartInbox: smartInboxEn,
    },
  },
  lng: defaultLocale,
  fallbackLng: 'en',
  defaultNS: 'smartInbox',
  interpolation: {
    escapeValue: false,
  },
});

export default i18n;
