import { sayInArabic } from './arabic.js';
import { MoneyError } from './errors.js';
import { sayInFrench } from './french.js';

/** Options for {@link dinarInWords} / `Dinar.inWords`. */
export interface WordsOptions {
  /** The language: French as on a cheque, or Arabic. Defaults to `'fr'`. */
  locale?: 'fr' | 'ar';
}

/**
 * Say an integer centime amount in words, as a receipt or a cheque closes it against an addition.
 * The centimes are always said, and nothing is a digit. A fraction of a centime is rounded, and zero has no sign.
 *
 * @example
 * dinarInWords(120080)                    // "mille deux cents dinars et quatre-vingts centimes"
 * dinarInWords(120080, { locale: 'ar' })  // "ألف ومائتا دينار وثمانون سنتيما"
 */
export function dinarInWords(centimes: number, options: WordsOptions = {}): string {
  if (!Number.isFinite(centimes)) {
    throw new MoneyError('Centimes must be a finite number', 'NOT_FINITE');
  }
  // Rounded as formatDinar rounds.
  const amount = Math.round(Math.abs(centimes));
  if (!Number.isSafeInteger(amount)) {
    throw new MoneyError('Amount is too large to represent safely', 'OVERFLOW');
  }

  const say = options.locale === 'ar' ? sayInArabic : sayInFrench;
  const rest = amount % 100;
  return say(centimes < 0 && amount > 0, (amount - rest) / 100, rest);
}
