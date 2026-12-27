import type { LocaleCode } from '../../types';
import { getFormatLocale } from '../locale';
import { en, type Catalog, type TranslationKey } from './en';
import { es } from './es';
import { fr } from './fr';
import { de } from './de';
import { it } from './it';
import { pt } from './pt';
import { nl } from './nl';
import { pl } from './pl';
import { sv } from './sv';
import { da } from './da';
import { nb } from './nb';
import { fi } from './fi';
import { tr } from './tr';
import { ja } from './ja';
import { zh } from './zh';
import { ko } from './ko';

/** Translated catalogs by locale. Locales without a catalog (en-US, en-GB) use English. */
export const CATALOGS: Partial<Record<LocaleCode, Catalog>> = {
  'es-ES': es,
  'fr-FR': fr,
  'de-DE': de,
  'it-IT': it,
  'pt-BR': pt,
  'nl-NL': nl,
  'pl-PL': pl,
  'sv-SE': sv,
  'da-DK': da,
  'nb-NO': nb,
  'fi-FI': fi,
  'tr-TR': tr,
  'ja-JP': ja,
  'zh-CN': zh,
  'ko-KR': ko,
};

export type TranslationVars = Record<string, string | number>;

/** Translate one key for an explicit locale. Falls back to English for missing keys. */
export function translate(locale: LocaleCode, key: TranslationKey, vars?: TranslationVars): string {
  const template = CATALOGS[locale]?.[key] ?? en[key];
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

/** Translate one key for the active locale from settings. */
export function t(key: TranslationKey, vars?: TranslationVars): string {
  return translate(getFormatLocale(), key, vars);
}

export { en };
export type { Catalog, TranslationKey };
