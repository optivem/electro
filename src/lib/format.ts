// Locale-aware numbers for every figure on screen: amounts in €, hours, measurements with their unit.
import { useTranslation } from "react-i18next";
import { localeOf } from "@/i18n";

const cache = new Map<string, Intl.NumberFormat>();
const nf = (locale: string, min: number, max: number) => {
  const k = `${locale}|${min}|${max}`;
  let f = cache.get(k);
  if (!f) { f = new Intl.NumberFormat(locale, { minimumFractionDigits: min, maximumFractionDigits: max }); cache.set(k, f); }
  return f;
};

/** 1234.5 -> "1.234,50 €" (de, sr). */
export const formatMoney = (n: number, locale: string) => `${nf(locale, 2, 2).format(n)} €`;
/** Whole numbers and counts. */
export const formatInt = (n: number, locale: string) => nf(locale, 0, 0).format(n);
/** A measured value with its unit: 0.35 Ω, 28 ms, 250 MΩ. */
export const formatUnit = (n: number, unit: string, locale: string, digits = 2) => `${nf(locale, 0, digits).format(n)} ${unit}`;

/** The formatters bound to the active language. */
export function useFormat() {
  const { i18n } = useTranslation();
  const locale = localeOf(i18n.language);
  return {
    locale,
    money: (n: number) => formatMoney(n, locale),
    int: (n: number) => formatInt(n, locale),
    unit: (n: number, unit: string, digits?: number) => formatUnit(n, unit, locale, digits),
  };
}
