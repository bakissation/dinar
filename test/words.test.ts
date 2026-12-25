import { describe, it, expect } from 'vitest';
import { Dinar, MoneyError, dinarInWords } from '../src/index.js';

const both = (centimes: number): string[] => [
  dinarInWords(centimes),
  dinarInWords(centimes, { locale: 'ar' }),
];

describe('dinarInWords', () => {
  it.each([
    [0, 'zéro dinar et zéro centime', 'صفر دينار وصفر سنتيم'],
    [150, 'un dinar et cinquante centimes', 'دينار واحد وخمسون سنتيما'],
    [-2, 'moins zéro dinar et deux centimes', 'ناقص صفر دينار وسنتيمان'],
    [8000, 'quatre-vingts dinars et zéro centime', 'ثمانون دينارا وصفر سنتيم'],
    [8191, 'quatre-vingt-un dinars et quatre-vingt-onze centimes', 'واحد وثمانون دينارا وواحد وتسعون سنتيما'],
    [10303, 'cent trois dinars et trois centimes', 'مائة وثلاثة دنانير وثلاثة سنتيمات'],
    [120080, 'mille deux cents dinars et quatre-vingts centimes', 'ألف ومائتا دينار وثمانون سنتيما'],
    [200000, 'deux mille dinars et zéro centime', 'ألفا دينار وصفر سنتيم'],
    [
      7128194,
      'soixante et onze mille deux cent quatre-vingt-un dinars et quatre-vingt-quatorze centimes',
      'واحد وسبعون ألفا ومائتان وواحد وثمانون دينارا وأربعة وتسعون سنتيما',
    ],
    [8004500, 'quatre-vingt mille quarante-cinq dinars et zéro centime', 'ثمانون ألفا وخمسة وأربعون دينارا وصفر سنتيم'],
    [20050000, 'deux cent mille cinq cents dinars et zéro centime', 'مائتا ألف وخمسمائة دينار وصفر سنتيم'],
    [100000000, 'un million de dinars et zéro centime', 'مليون دينار وصفر سنتيم'],
    [20000000000, 'deux cents millions de dinars et zéro centime', 'مائتا مليون دينار وصفر سنتيم'],
  ])('says %i', (centimes, french, arabic) => {
    expect(both(centimes)).toEqual([french, arabic]);
  });

  // Whole amounts of the Journal officiel, 1/2026, Arabic edition: pages 7 (in the genitive there), 6 and 7.
  it.each([
    [24_000, 'أربعة وعشرون ألف دينار'],
    [404_400_000, 'أربعمائة وأربعة ملايين وأربعمائة ألف دينار'],
    [34_163_206_000, 'أربعة وثلاثون مليارا ومائة وثلاثة وستون مليونا ومائتان وستة آلاف دينار'],
  ])('says %i dinars as the law writes them', (dinars, arabic) => {
    expect(dinarInWords(dinars * 100, { locale: 'ar' })).toBe(`${arabic} وصفر سنتيم`);
  });

  it('says the largest amount', () => {
    expect(dinarInWords(Number.MAX_SAFE_INTEGER)).toBe(
      'quatre-vingt-dix mille soixante et onze milliards neuf cent quatre-vingt-douze millions ' +
        'cinq cent quarante-sept mille quatre cent neuf dinars et quatre-vingt-onze centimes',
    );
  });

  it('rounds a fraction of a centime, and says no sign on zero', () => {
    expect(dinarInWords(150.4)).toBe(dinarInWords(150));
    expect(dinarInWords(150.5)).toBe(dinarInWords(151));
    expect(dinarInWords(-0.4)).toBe(dinarInWords(0));
    expect(dinarInWords(-0)).toBe(dinarInWords(0));
  });

  it('refuses what is no amount', () => {
    const code = (centimes: number): unknown => {
      try {
        return dinarInWords(centimes);
      } catch (error) {
        return error instanceof MoneyError ? error.code : error;
      }
    };
    expect(code(NaN)).toBe('NOT_FINITE');
    expect(code(-Infinity)).toBe('NOT_FINITE');
    expect(code(2 ** 53)).toBe('OVERFLOW');
  });

  it('gives each amount its own words, without a digit or a letter of the other language', () => {
    const seen = new Map<string, number>();
    let state = 20261224;
    for (let round = 0; round < 20_000; round += 1) {
      state = (state * 48271) % 2147483647;
      const centimes = (state * 4194304 + round) % 10 ** (1 + (round % 16));
      const [french = '', arabic = ''] = both(centimes);
      expect(french).toMatch(/^[a-zé]+(?:[ -][a-zé]+)+$/);
      expect(arabic).toMatch(/^[\u0621-\u064a]+(?: [\u0621-\u064a]+)+$/);
      for (const text of [french, arabic]) {
        expect(seen.get(text) ?? centimes).toBe(centimes);
        seen.set(text, centimes);
      }
    }
  });
});

describe('Dinar.inWords', () => {
  it('says the amount', () => {
    const price = Dinar.fromDinars(1200.8);
    expect(price.inWords()).toBe('mille deux cents dinars et quatre-vingts centimes');
    expect(price.inWords({ locale: 'ar' })).toBe('ألف ومائتا دينار وثمانون سنتيما');
  });
});
