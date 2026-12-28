import type { LocaleCode } from '../../types';
import { getFormatLocale } from '../locale';
import { en as coreEn, type Catalog, type TranslationKey as CoreTranslationKey } from './en';
import { enPagesA } from './en-pages-a';
import { enPagesB } from './en-pages-b';
import { enPagesC } from './en-pages-c';
import { enPagesD } from './en-pages-d';
import { enPagesE } from './en-pages-e';
import { enData } from './en-data';
import { enLibA } from './en-lib-a';
import { enLibB } from './en-lib-b';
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
import { esExtraA } from './extra/es-a';
import { esExtraB } from './extra/es-b';
import { esExtraC } from './extra/es-c';
import { esExtraD } from './extra/es-d';
import { frExtraA } from './extra/fr-a';
import { frExtraB } from './extra/fr-b';
import { frExtraC } from './extra/fr-c';
import { frExtraD } from './extra/fr-d';
import { deExtraA } from './extra/de-a';
import { deExtraB } from './extra/de-b';
import { deExtraC } from './extra/de-c';
import { deExtraD } from './extra/de-d';
import { itExtraA } from './extra/it-a';
import { itExtraB } from './extra/it-b';
import { itExtraC } from './extra/it-c';
import { itExtraD } from './extra/it-d';
import { ptExtraA } from './extra/pt-a';
import { ptExtraB } from './extra/pt-b';
import { ptExtraC } from './extra/pt-c';
import { ptExtraD } from './extra/pt-d';
import { nlExtraA } from './extra/nl-a';
import { nlExtraB } from './extra/nl-b';
import { nlExtraC } from './extra/nl-c';
import { nlExtraD } from './extra/nl-d';
import { plExtraA } from './extra/pl-a';
import { plExtraB } from './extra/pl-b';
import { plExtraC } from './extra/pl-c';
import { plExtraD } from './extra/pl-d';
import { svExtraA } from './extra/sv-a';
import { svExtraB } from './extra/sv-b';
import { svExtraC } from './extra/sv-c';
import { svExtraD } from './extra/sv-d';
import { daExtraA } from './extra/da-a';
import { daExtraB } from './extra/da-b';
import { daExtraC } from './extra/da-c';
import { daExtraD } from './extra/da-d';
import { nbExtraA } from './extra/nb-a';
import { nbExtraB } from './extra/nb-b';
import { nbExtraC } from './extra/nb-c';
import { nbExtraD } from './extra/nb-d';
import { fiExtraA } from './extra/fi-a';
import { fiExtraB } from './extra/fi-b';
import { fiExtraC } from './extra/fi-c';
import { fiExtraD } from './extra/fi-d';
import { trExtraA } from './extra/tr-a';
import { trExtraB } from './extra/tr-b';
import { trExtraC } from './extra/tr-c';
import { trExtraD } from './extra/tr-d';
import { jaExtraA } from './extra/ja-a';
import { jaExtraB } from './extra/ja-b';
import { jaExtraC } from './extra/ja-c';
import { jaExtraD } from './extra/ja-d';
import { zhExtraA } from './extra/zh-a';
import { zhExtraB } from './extra/zh-b';
import { zhExtraC } from './extra/zh-c';
import { zhExtraD } from './extra/zh-d';
import { koExtraA } from './extra/ko-a';
import { koExtraB } from './extra/ko-b';
import { koExtraC } from './extra/ko-c';
import { koExtraD } from './extra/ko-d';

/** All English source strings: core shell/settings text plus every view, data and helper label. */
export const en = {
  ...coreEn,
  ...enPagesA,
  ...enPagesB,
  ...enPagesC,
  ...enPagesD,
  ...enPagesE,
  ...enData,
  ...enLibA,
  ...enLibB,
} as const;

export type TranslationKey = keyof typeof en;

function withExtras(
  base: Catalog,
  a: Record<string, string>,
  b: Record<string, string>,
  c: Record<string, string>,
  d: Record<string, string>,
): Record<string, string> {
  return { ...base, ...a, ...b, ...c, ...d };
}

/** Complete translated catalogs by locale. Locales without a catalog (en-US, en-GB) use English. */
export const CATALOGS: Partial<Record<LocaleCode, Record<string, string>>> = {
  'es-ES': withExtras(es, esExtraA, esExtraB, esExtraC, esExtraD),
  'fr-FR': withExtras(fr, frExtraA, frExtraB, frExtraC, frExtraD),
  'de-DE': withExtras(de, deExtraA, deExtraB, deExtraC, deExtraD),
  'it-IT': withExtras(it, itExtraA, itExtraB, itExtraC, itExtraD),
  'pt-BR': withExtras(pt, ptExtraA, ptExtraB, ptExtraC, ptExtraD),
  'nl-NL': withExtras(nl, nlExtraA, nlExtraB, nlExtraC, nlExtraD),
  'pl-PL': withExtras(pl, plExtraA, plExtraB, plExtraC, plExtraD),
  'sv-SE': withExtras(sv, svExtraA, svExtraB, svExtraC, svExtraD),
  'da-DK': withExtras(da, daExtraA, daExtraB, daExtraC, daExtraD),
  'nb-NO': withExtras(nb, nbExtraA, nbExtraB, nbExtraC, nbExtraD),
  'fi-FI': withExtras(fi, fiExtraA, fiExtraB, fiExtraC, fiExtraD),
  'tr-TR': withExtras(tr, trExtraA, trExtraB, trExtraC, trExtraD),
  'ja-JP': withExtras(ja, jaExtraA, jaExtraB, jaExtraC, jaExtraD),
  'zh-CN': withExtras(zh, zhExtraA, zhExtraB, zhExtraC, zhExtraD),
  'ko-KR': withExtras(ko, koExtraA, koExtraB, koExtraC, koExtraD),
};

export type TranslationVars = Record<string, string | number>;

/** Translate one key for an explicit locale. Falls back to English for missing keys. */
export function translate(locale: LocaleCode, key: TranslationKey | string, vars?: TranslationVars): string {
  const catalog = CATALOGS[locale];
  const template = catalog?.[key] ?? (en as Record<string, string>)[key] ?? key;
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

/** Translate one key for the active locale from settings. */
export function t(key: TranslationKey | string, vars?: TranslationVars): string {
  return translate(getFormatLocale(), key, vars);
}

const REGION_KEYS: Record<string, TranslationKey> = {
  'North America': 'region.northAmerica',
  Caribbean: 'region.caribbean',
  'South America': 'region.southAmerica',
  Europe: 'region.europe',
  Africa: 'region.africa',
  'Middle East': 'region.middleEast',
  Asia: 'region.asia',
  Oceania: 'region.oceania',
};

/** Display label for a flying or airport region. The stored region value stays in English. */
export function regionLabel(region: string): string {
  return t(REGION_KEYS[region] ?? region);
}

export { coreEn };
export type { Catalog, CoreTranslationKey };
