// Nominative, without vowel marks, as the Journal officiel writes its amounts.

const UNDER_11 = [
  'صفر', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة',
] as const;

const TENS = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'] as const;

const HUNDREDS = [
  '', 'مائة', 'مائتان', 'ثلاثمائة', 'أربعمائة', 'خمسمائة', 'ستمائة', 'سبعمائة', 'ثمانمائة', 'تسعمائة',
] as const;

/** The forms of something that is counted. */
interface Noun {
  /** One, and after a number that ends on 00, 01 or 02. */
  singular: string;
  dual: string;
  /** The dual right before another noun. */
  dualBeforeANoun: string;
  /** After 3 to 10. */
  plural: string;
  /** After 11 to 99: the singular in the accusative. */
  accusative: string;
}

const DINAR: Noun = {
  singular: 'دينار',
  dual: 'ديناران',
  dualBeforeANoun: 'دينارا',
  plural: 'دنانير',
  accusative: 'دينارا',
};
const CENTIME: Noun = {
  singular: 'سنتيم',
  dual: 'سنتيمان',
  dualBeforeANoun: 'سنتيما',
  plural: 'سنتيمات',
  accusative: 'سنتيما',
};
const SCALES: readonly (readonly [number, Noun])[] = [
  [
    1_000_000_000,
    { singular: 'مليار', dual: 'ملياران', dualBeforeANoun: 'مليارا', plural: 'ملايير', accusative: 'مليارا' },
  ],
  [
    1_000_000,
    { singular: 'مليون', dual: 'مليونان', dualBeforeANoun: 'مليونا', plural: 'ملايين', accusative: 'مليونا' },
  ],
  [1000, { singular: 'ألف', dual: 'ألفان', dualBeforeANoun: 'ألفا', plural: 'آلاف', accusative: 'ألفا' }],
];

export function sayInArabic(isNegative: boolean, dinars: number, centimes: number): string {
  return `${isNegative ? 'ناقص ' : ''}${counted(dinars, DINAR)} و${counted(centimes, CENTIME)}`;
}

function counted(count: number, noun: Noun): string {
  if (count === 1) return `${noun.singular} ${UNDER_11[1]}`;
  if (count === 2) return noun.dual;

  return `${numberBeforeANoun(count)} ${nounAfter(noun, count, false)}`;
}

/** A noun after a number of three or more. It follows the last part of its own number. */
function nounAfter(noun: Noun, count: number, isBeforeANoun: boolean): string {
  const last = count % 100;
  if (last >= 3 && last <= 10) return noun.plural;

  return last > 10 && !isBeforeANoun ? noun.accusative : noun.singular;
}

/** So many thousands, millions or milliards. */
function scale(noun: Noun, count: number, isBeforeANoun: boolean): string {
  if (count === 1) return noun.singular;
  if (count === 2) return isBeforeANoun ? noun.dualBeforeANoun : noun.dual;

  return `${numberBeforeANoun(count)} ${nounAfter(noun, count, isBeforeANoun)}`;
}

/** The parts from the largest to the smallest. The last one loses its ending, because the noun is right after it. */
function numberBeforeANoun(count: number): string {
  const parts: string[] = [];
  let rest = count;

  for (const [size, noun] of SCALES) {
    const many = Math.floor(rest / size);
    rest %= size;
    if (many > 0) parts.push(scale(noun, many, rest === 0));
  }

  const hundreds = Math.floor(rest / 100);
  const units = rest % 100;
  if (hundreds > 0) parts.push(hundreds === 2 && units === 0 ? 'مائتا' : (HUNDREDS[hundreds] ?? ''));
  if (units > 0 || count === 0) parts.push(under100(units));

  return parts.join(' و');
}

function under100(count: number): string {
  if (count <= 10) return UNDER_11[count] ?? '';
  if (count === 11) return 'أحد عشر';
  if (count === 12) return 'اثنا عشر';

  const unit = count % 10;
  if (count < 20) return `${UNDER_11[unit]} عشر`;

  const ten = TENS[Math.floor(count / 10)] ?? '';
  return unit === 0 ? ten : `${UNDER_11[unit]} و${ten}`;
}
