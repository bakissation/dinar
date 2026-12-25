// The spelling before the reform of 1990, as in Algerian official texts: a hyphen under a hundred only.

const UNDER_20 = [
  'zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze',
  'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf',
] as const;

const TENS = ['', '', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante', '', 'quatre-vingt'] as const;

const SCALES = [
  [1_000_000_000, 'milliard'],
  [1_000_000, 'million'],
] as const;

export function sayInFrench(isNegative: boolean, dinars: number, centimes: number): string {
  return `${isNegative ? 'moins ' : ''}${counted(dinars, 'dinar')} et ${counted(centimes, 'centime')}`;
}

function counted(count: number, noun: string): string {
  // A million and a milliard are nouns: un million de dinars.
  const of = count > 0 && count % 1_000_000 === 0 ? 'de ' : '';

  return `${numberInFrench(count)} ${of}${noun}${plural(count)}`;
}

function plural(count: number): string {
  return count >= 2 ? 's' : '';
}

function numberInFrench(count: number): string {
  if (count === 0) return UNDER_20[0];

  const parts: string[] = [];
  let rest = count;

  for (const [size, noun] of SCALES) {
    const many = Math.floor(rest / size);
    rest %= size;
    if (many > 0) parts.push(`${numberInFrench(many)} ${noun}${plural(many)}`);
  }

  const thousands = Math.floor(rest / 1000);
  rest %= 1000;
  if (thousands === 1) {
    parts.push('mille');
  } else if (thousands > 1) {
    parts.push(`${under1000(thousands, false)} mille`);
  }
  if (rest > 0) parts.push(under1000(rest, true));

  return parts.join(' ');
}

/** `vingt` and `cent` take an s when they are multiplied and nothing follows, neither a number nor `mille`. */
function under1000(count: number, isLast: boolean): string {
  const hundreds = Math.floor(count / 100);
  const rest = count % 100;
  if (hundreds === 0) return under100(rest, isLast);

  const hundred = hundreds === 1 ? 'cent' : `${under100(hundreds, true)} cent`;
  if (rest > 0) return `${hundred} ${under100(rest, isLast)}`;

  return hundreds > 1 && isLast ? `${hundred}s` : hundred;
}

function under100(count: number, isLast: boolean): string {
  if (count < 20) return UNDER_20[count] ?? '';

  // Seventy and ninety go on from sixty and eighty: soixante-dix, quatre-vingt-dix.
  const digit = Math.floor(count / 10);
  const ten = digit === 7 || digit === 9 ? digit - 1 : digit;
  const unit = count - ten * 10;
  const word = TENS[ten] ?? '';

  if (unit === 0) return ten === 8 && isLast ? `${word}s` : word;
  if ((unit === 1 || unit === 11) && ten !== 8) return `${word} et ${UNDER_20[unit]}`;

  return `${word}-${UNDER_20[unit]}`;
}
