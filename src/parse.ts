import { MoneyError } from './errors.js';

// Eastern Arabic (٠-٩) and Persian (۰-۹) digit ranges, normalized to ASCII.
function normalizeDigits(input: string): string {
  return input
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

const CURRENCY = ['dzd', 'dinars', 'dinar', 'da', 'دينار', 'دج'];

function withoutCurrency(text: string): string {
  let s = text.trim();
  for (;;) {
    const word = CURRENCY.find((w) => s.startsWith(w) || s.endsWith(w));
    if (word === undefined) return s;
    s = (s.startsWith(word) ? s.slice(word.length) : s.slice(0, -word.length)).trim();
  }
}

/**
 * Parse a human-written Dinar amount into an integer count of centimes,
 * without ever going through floating-point multiplication.
 *
 * Rules (documented contract):
 * - Whitespace (incl. NBSP / narrow / thin spaces) is always a thousands separator.
 * - `.` and `,` are accepted; the **last** one in the string is the decimal point,
 *   any earlier ones are thousands separators and must all be the same one.
 * - Currency tokens (`DA`, `DZD`, `دج`, `دينار`) are tolerated at either end, Arabic
 *   separators (٫ ٬) and direction marks anywhere. The comma of an Arabic keyboard (،) is a comma.
 * - More than two decimal places are rounded half-up to the centime.
 *
 * @example
 * parseDinar('806,5')      // 80650
 * parseDinar('1 234,56')   // 123456
 * parseDinar('1,234.56')   // 123456
 * parseDinar('5000 DA')    // 500000
 */
export function parseDinar(input: string): number {
  if (typeof input !== 'string') {
    throw new MoneyError('Amount to parse must be a string', 'PARSE_ERROR');
  }

  if (input.trim() === '') {
    throw new MoneyError('Amount cannot be empty', 'PARSE_ERROR');
  }

  // Direction marks go, Arabic separators become their equals (٫ and ، comma, ٬ thousands).
  let s = normalizeDigits(input)
    .toLowerCase()
    .replace(/[\u200e\u200f\u061c]/g, '')
    .replace(/[٫،]/g, ',')
    .replace(/٬/g, ' ');
  s = withoutCurrency(s);

  let sign = 1;
  if (s.startsWith('-') || s.startsWith('+')) {
    sign = s.startsWith('-') ? -1 : 1;
    s = withoutCurrency(s.slice(1));
  }

  // Drop every flavour of space (JS \s covers NBSP / narrow / thin); all are thousands separators.
  s = s.replace(/\s/g, '');

  // The last '.' or ',' is the decimal point; everything before it is integer.
  const lastSep = Math.max(s.lastIndexOf('.'), s.lastIndexOf(','));
  const grouped = lastSep === -1 ? s : s.slice(0, lastSep);
  const intDigits = grouped.replace(/[.,]/g, '');
  const decDigits = lastSep === -1 ? '' : s.slice(lastSep + 1);

  // '1,234.567,89': both separators used for thousands, so neither reading is safe.
  const isMixed = grouped.includes('.') && grouped.includes(',');
  if (isMixed || !/^\d+$/.test(intDigits + decDigits)) {
    throw new MoneyError(`Cannot parse "${input}" as a Dinar amount`, 'PARSE_ERROR');
  }

  let centimes: number;
  if (decDigits.length <= 2) {
    centimes = Number(intDigits) * 100 + Number(decDigits.padEnd(2, '0') || '0');
  } else {
    // Round half-up using the third decimal digit.
    let base = Number(intDigits) * 100 + Number(decDigits.slice(0, 2));
    if (decDigits.charCodeAt(2) - 48 >= 5) base += 1;
    centimes = base;
  }

  if (!Number.isSafeInteger(centimes)) {
    throw new MoneyError(`Amount "${input}" is too large to represent safely`, 'OVERFLOW');
  }

  return centimes === 0 ? 0 : sign * centimes; // never -0
}
