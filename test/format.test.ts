import { describe, it, expect } from 'vitest';
import { Dinar, formatDinar } from '../src/index.js';

// Separators come from the platform's Intl/ICU data, so assertions check
// structure (digits, decimals, symbol) rather than exact separator glyphs.

describe('formatDinar', () => {
  it('renders two decimals and the DA symbol by default', () => {
    const s = formatDinar(123456);
    expect(s).toMatch(/234/);
    expect(s).toMatch(/56/);
    expect(s).toContain('DA');
  });

  it('can omit the symbol', () => {
    const s = formatDinar(123456, { symbol: false });
    expect(s).not.toContain('DA');
    expect(s).toMatch(/56/);
  });

  it('uses the Arabic symbol for the ar locale', () => {
    const s = formatDinar(123456, { locale: 'ar' });
    expect(s).toContain('دج');
  });

  it('always shows two fraction digits', () => {
    expect(formatDinar(500000, { symbol: false })).toMatch(/00$/);
    expect(formatDinar(50, { symbol: false })).toMatch(/50$/);
  });

  it('keeps the sign on negative amounts', () => {
    expect(formatDinar(-5000)).toMatch(/-|−/);
    expect(formatDinar(-5)).toMatch(/-|−/);
  });

  it('writes no sign on zero', () => {
    expect(formatDinar(-0)).toBe(formatDinar(0));
  });

  it('writes the sign between thousands that is asked for', () => {
    for (const locale of ['fr', 'ar'] as const) {
      const text = (group: 'narrow-space' | 'full-stop', centimes = 123456789): string =>
        formatDinar(centimes, { locale, group, symbol: false });
      expect(text('narrow-space')).toBe('1\u202f234\u202f567,89');
      expect(text('full-stop')).toBe('1.234.567,89');
      expect(text('narrow-space', 10000)).toBe('100,00');
      expect(text('narrow-space', -500000)).toMatch(/-5\u202f000,00$/);
      expect(formatDinar(123456, { locale, group: 'locale' })).toBe(formatDinar(123456, { locale }));
    }
  });

  it('writes every centime of the largest amounts', () => {
    expect(formatDinar(Number.MAX_SAFE_INTEGER, { symbol: false })).toMatch(/409\D91$/);
    expect(formatDinar(Number.MAX_SAFE_INTEGER - 1, { symbol: false })).toMatch(/409\D90$/);
    expect(formatDinar(-Number.MAX_SAFE_INTEGER, { symbol: false })).toMatch(/409\D91$/);
  });
});

describe('Dinar.format / toString', () => {
  it('formats via the instance', () => {
    expect(Dinar.fromDinars(1234.56).format()).toContain('DA');
  });

  it('writes what fromString reads', () => {
    for (const centimes of [0, 5, -5, 123456, -123456, 1000000005, Number.MAX_SAFE_INTEGER]) {
      for (const locale of ['fr', 'ar'] as const) {
        const text = Dinar.fromCentimes(centimes).format({ locale });
        expect(Dinar.fromString(text).centimes).toBe(centimes);
      }
    }
  });

  it('keeps the sign of the locale when the group is none of the three', () => {
    for (const group of [null, 'narrow'] as unknown as 'locale'[]) {
      expect(formatDinar(123456789, { group })).toBe(formatDinar(123456789));
    }
  });

  it('toString uses the default format', () => {
    expect(Dinar.fromDinars(1234.56).toString()).toBe(Dinar.fromDinars(1234.56).format());
  });
});
