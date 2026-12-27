import type { CurrencyCode, LocaleCode } from '../types';

export interface CurrencyOption {
  code: CurrencyCode;
  label: string;
  /** Approximate units per US dollar. Used for display only. */
  rate: number;
}

export interface LocaleOption {
  code: LocaleCode;
  label: string;
}

/** Approximate display rates. Career amounts are always stored and validated in USD. */
export const CURRENCY_OPTIONS: CurrencyOption[] = [
  { code: 'USD', label: 'US Dollar (USD)', rate: 1 },
  { code: 'EUR', label: 'Euro (EUR)', rate: 0.92 },
  { code: 'GBP', label: 'British Pound (GBP)', rate: 0.79 },
  { code: 'CAD', label: 'Canadian Dollar (CAD)', rate: 1.38 },
  { code: 'AUD', label: 'Australian Dollar (AUD)', rate: 1.52 },
  { code: 'NZD', label: 'New Zealand Dollar (NZD)', rate: 1.65 },
  { code: 'JPY', label: 'Japanese Yen (JPY)', rate: 152 },
  { code: 'KRW', label: 'South Korean Won (KRW)', rate: 1350 },
  { code: 'CNY', label: 'Chinese Yuan (CNY)', rate: 7.25 },
  { code: 'HKD', label: 'Hong Kong Dollar (HKD)', rate: 7.8 },
  { code: 'SGD', label: 'Singapore Dollar (SGD)', rate: 1.35 },
  { code: 'INR', label: 'Indian Rupee (INR)', rate: 83.5 },
  { code: 'CHF', label: 'Swiss Franc (CHF)', rate: 0.88 },
  { code: 'SEK', label: 'Swedish Krona (SEK)', rate: 10.5 },
  { code: 'NOK', label: 'Norwegian Krone (NOK)', rate: 10.8 },
  { code: 'DKK', label: 'Danish Krone (DKK)', rate: 6.9 },
  { code: 'PLN', label: 'Polish Zloty (PLN)', rate: 4.0 },
  { code: 'CZK', label: 'Czech Koruna (CZK)', rate: 23.2 },
  { code: 'BRL', label: 'Brazilian Real (BRL)', rate: 5.1 },
  { code: 'MXN', label: 'Mexican Peso (MXN)', rate: 17.2 },
  { code: 'AED', label: 'UAE Dirham (AED)', rate: 3.67 },
  { code: 'ZAR', label: 'South African Rand (ZAR)', rate: 18.5 },
  { code: 'TRY', label: 'Turkish Lira (TRY)', rate: 33.0 },
];

export const LOCALE_OPTIONS: LocaleOption[] = [
  { code: 'en-US', label: 'English (United States)' },
  { code: 'en-GB', label: 'English (United Kingdom)' },
  { code: 'es-ES', label: 'Español (España)' },
  { code: 'fr-FR', label: 'Français (France)' },
  { code: 'de-DE', label: 'Deutsch (Deutschland)' },
  { code: 'it-IT', label: 'Italiano (Italia)' },
  { code: 'pt-BR', label: 'Português (Brasil)' },
  { code: 'nl-NL', label: 'Nederlands (Nederland)' },
  { code: 'pl-PL', label: 'Polski (Polska)' },
  { code: 'sv-SE', label: 'Svenska (Sverige)' },
  { code: 'da-DK', label: 'Dansk (Danmark)' },
  { code: 'nb-NO', label: 'Norsk (Norge)' },
  { code: 'fi-FI', label: 'Suomi (Suomi)' },
  { code: 'tr-TR', label: 'Türkçe (Türkiye)' },
  { code: 'ja-JP', label: '日本語 (日本)' },
  { code: 'zh-CN', label: '中文 (中国)' },
  { code: 'ko-KR', label: '한국어 (대한민국)' },
];

const ZERO_DECIMAL_CURRENCIES = new Set<CurrencyCode>(['JPY', 'KRW']);

let activeLocale: LocaleCode = 'en-US';
let activeCurrency: CurrencyCode = 'USD';

const formatters = new Map<string, Intl.NumberFormat>();

export function isCurrencyCode(value: unknown): value is CurrencyCode {
  return typeof value === 'string' && CURRENCY_OPTIONS.some((option) => option.code === value);
}

export function isLocaleCode(value: unknown): value is LocaleCode {
  return typeof value === 'string' && LOCALE_OPTIONS.some((option) => option.code === value);
}

/** Set the active currency and locale for all format helpers. Unknown values fall back to USD and en-US. */
export function applyFormatSettings(locale: unknown, currency: unknown): void {
  activeLocale = isLocaleCode(locale) ? locale : 'en-US';
  activeCurrency = isCurrencyCode(currency) ? currency : 'USD';
}

export function getFormatLocale(): LocaleCode {
  return activeLocale;
}

export function getFormatCurrency(): CurrencyCode {
  return activeCurrency;
}

function currencyRate(code: CurrencyCode): number {
  return CURRENCY_OPTIONS.find((option) => option.code === code)?.rate ?? 1;
}

function numberFormat(key: string, options: Intl.NumberFormatOptions): Intl.NumberFormat {
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(activeLocale, options);
    formatters.set(key, formatter);
  }
  return formatter;
}

/** Format a USD amount in the active currency and locale. */
export function formatCurrency(value: number, showCents = false): string {
  const digits = ZERO_DECIMAL_CURRENCIES.has(activeCurrency) ? 0 : showCents ? 2 : 0;
  const formatter = numberFormat(`${activeLocale}|${activeCurrency}|${digits}`, {
    style: 'currency',
    currency: activeCurrency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return formatter.format(value * currencyRate(activeCurrency));
}

/** Format a plain number in the active locale. */
export function formatNumber(value: number, decimals = 0): string {
  const formatter = numberFormat(`${activeLocale}|num|${decimals}`, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return formatter.format(value);
}

/** Format a number in the active locale with no trailing zeros, up to maxDecimals fraction digits. */
export function formatNumberAuto(value: number, maxDecimals = 2): string {
  const formatter = numberFormat(`${activeLocale}|auto|${maxDecimals}`, {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  });
  return formatter.format(value);
}
