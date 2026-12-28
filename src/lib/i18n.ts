import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import * as Localization from 'expo-localization';
import { storage } from './storage';
import it from '../locales/it.json';
import es from '../locales/es.json';
import type { Lang } from './types';

const LANG_KEY = 'unbound_lang';

// Plurali (es. «1 Like» / «3 Like»): se il motore JavaScript del telefono non ha Intl.PluralRules,
// basta la regola di italiano e spagnolo, «one» solo per 1.
if (typeof Intl !== 'undefined' && typeof Intl.PluralRules === 'undefined') {
  class SimplePluralRules {
    select(n: number) {
      return n === 1 ? 'one' : 'other';
    }
    resolvedOptions() {
      return { locale: 'it', pluralCategories: ['one', 'other'] };
    }
    static supportedLocalesOf(locales: string[]) {
      return locales;
    }
  }
  (Intl as unknown as { PluralRules: unknown }).PluralRules = SimplePluralRules;
}

i18n.use(initReactI18next).init({
  resources: { it: { translation: it }, es: { translation: es } },
  lng: 'it',
  fallbackLng: 'it',
  interpolation: { escapeValue: false },
});

// Versione da computer: la pagina dichiara la lingua in uso (lettori di schermo, traduzione del browser)
i18n.on('languageChanged', (lng) => {
  const doc = (globalThis as { document?: { documentElement?: { lang: string } } }).document;
  if (doc?.documentElement) doc.documentElement.lang = lng === 'es' ? 'es' : 'it';
});

/** Lingua all'avvio: quella scelta in precedenza, altrimenti quella del telefono (spagnolo o italiano) */
export async function initLanguage(): Promise<void> {
  const saved = await storage.getItemAsync(LANG_KEY);
  const device = Localization.getLocales()[0]?.languageCode;
  const lang: Lang = saved === 'it' || saved === 'es' ? saved : device === 'es' ? 'es' : 'it';
  await i18n.changeLanguage(lang);
}

export async function setAppLanguage(lang: Lang): Promise<void> {
  await storage.setItemAsync(LANG_KEY, lang);
  await i18n.changeLanguage(lang);
}

export function currentLanguage(): Lang {
  return i18n.language === 'es' ? 'es' : 'it';
}

/** Indirizzo di una pagina legale nella lingua dell'app */
export function legalUrl(base: string): string {
  return `${base}?lang=${currentLanguage()}`;
}

/** Etichetta tradotta di un'opzione, es. optionLabel('interest', 'music') */
export function optionLabel(kind: string, code: string): string {
  return i18n.t(`options.${kind}.${code}`, { defaultValue: code });
}

/** Messaggio di errore tradotto a partire dal codice delle API */
export function errorMessage(code: string): string {
  return i18n.t(`errors.${code}`, { defaultValue: i18n.t('errors.generic') });
}

export default i18n;
