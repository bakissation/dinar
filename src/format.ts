/** Options for {@link formatDinar} / `Dinar.format`. */
export interface FormatOptions {
  /**
   * Locale flavour. `'fr'` → `fr-DZ`, `'ar'` → `ar-DZ`.
   * Algeria uses Western (Latin) digits in both; only separators and the
   * currency symbol differ. Defaults to `'fr'`.
   */
  locale?: 'fr' | 'ar';
  /** Append the currency symbol (`DA` / `دج`). Defaults to `true`. */
  symbol?: boolean;
}

const SYMBOL: Record<'fr' | 'ar', string> = {
  fr: 'DA',
  ar: 'دج',
};

const NBSP = ' ';

/**
 * Format an integer centime amount as a localized Algerian Dinar string.
 *
 * @example
 * formatDinar(123456)                      // "1 234,56 DA"
 * formatDinar(123456, { symbol: false })   // "1 234,56"
 * formatDinar(123456, { locale: 'ar' })    // "1 234,56 دج"
 */
export function formatDinar(centimes: number, options: FormatOptions = {}): string {
  const { locale = 'fr', symbol = true } = options;
  const tag = locale === 'ar' ? 'ar-DZ' : 'fr-DZ';
  // centimes / 100 is not exact above 2^46 dinars, so the decimals are put in by hand.
  const amount = Math.round(Math.abs(centimes));
  const dinars = (amount - (amount % 100)) / 100;
  const decimals = String(amount % 100).padStart(2, '0');
  const number = new Intl.NumberFormat(tag, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
    .formatToParts(centimes < 0 ? -dinars : dinars)
    .map((part) => (part.type === 'fraction' ? decimals : part.value))
    .join('');
  return symbol ? `${number}${NBSP}${SYMBOL[locale]}` : number;
}
