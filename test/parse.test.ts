import { describe, it, expect } from 'vitest';
import { parseDinar, MoneyError } from '../src/index.js';

describe('parseDinar', () => {
  it('parses plain integers and decimals', () => {
    expect(parseDinar('5000')).toBe(500000);
    expect(parseDinar('806.5')).toBe(80650);
    expect(parseDinar('806.50')).toBe(80650);
    expect(parseDinar('0.99')).toBe(99);
    expect(parseDinar('.5')).toBe(50);
  });

  it('treats a lone comma as the decimal point', () => {
    expect(parseDinar('806,5')).toBe(80650);
  });

  it('treats spaces as thousands separators', () => {
    expect(parseDinar('1 234,56')).toBe(123456);
    expect(parseDinar('1 234,56')).toBe(123456);
  });

  it('resolves both separators (last one is decimal)', () => {
    expect(parseDinar('1.234,56')).toBe(123456);
    expect(parseDinar('1,234.56')).toBe(123456);
  });

  it('tolerates currency tokens', () => {
    expect(parseDinar('5000 DA')).toBe(500000);
    expect(parseDinar('5000 DZD')).toBe(500000);
    expect(parseDinar('806,5 دج')).toBe(80650);
  });

  it('normalizes Arabic-Indic digits and separators', () => {
    expect(parseDinar('٨٠٦٫٥')).toBe(80650);
    expect(parseDinar('٥٠٠٠')).toBe(500000);
  });

  it('reads the comma of an Arabic keyboard as a comma', () => {
    expect(parseDinar('1234،56')).toBe(123456);
    expect(parseDinar('١٢٣٤،٥')).toBe(123450);
    expect(parseDinar('1،234،56')).toBe(123456);
    expect(parseDinar('1.234،56')).toBe(123456);
    expect(() => parseDinar('،')).toThrow(MoneyError);
  });

  it('handles signs', () => {
    expect(parseDinar('-806,5')).toBe(-80650);
    expect(parseDinar('+5000')).toBe(500000);
  });

  it('rounds beyond two decimals (half-up)', () => {
    expect(parseDinar('806.555')).toBe(80656);
    expect(parseDinar('806.554')).toBe(80655);
  });

  it('rejects empty and malformed input', () => {
    expect(() => parseDinar('')).toThrow(MoneyError);
    expect(() => parseDinar('   ')).toThrow(MoneyError);
    expect(() => parseDinar('abc')).toThrow(MoneyError);
    expect(() => parseDinar('1.2.x')).toThrow(MoneyError);
  });

  it('takes currency words at either end only', () => {
    expect(parseDinar('DA 5000')).toBe(500000);
    expect(parseDinar('-DA 5000')).toBe(-500000);
    expect(parseDinar('DA -5000')).toBe(-500000);
    expect(parseDinar('5000 Dinars')).toBe(500000);
    expect(() => parseDinar('12da34')).toThrow(MoneyError);
    expect(() => parseDinar('5 DA 6')).toThrow(MoneyError);
    expect(() => parseDinar('DA')).toThrow(MoneyError);
  });

  it('rejects a separator with no digit', () => {
    for (const text of ['.', ',', '-.', '. DA']) {
      expect(() => parseDinar(text)).toThrow(MoneyError);
    }
    expect(parseDinar('5.')).toBe(500);
  });

  it('rejects both separators used for thousands', () => {
    expect(() => parseDinar('1,234.567,89')).toThrow(MoneyError);
    expect(() => parseDinar('1.234,567.89')).toThrow(MoneyError);
    expect(parseDinar('1.234.567,89')).toBe(123456789);
  });

  it('ignores direction marks', () => {
    expect(parseDinar('\u200e-1.234,56\u00a0دج')).toBe(-123456);
    expect(parseDinar('\u200f5000')).toBe(500000);
    expect(parseDinar('\u061c5000')).toBe(500000);
  });

  it('stays fast on a long text', () => {
    expect(() => parseDinar(`${' '.repeat(200_000)}x`)).toThrow(MoneyError);
    expect(() => parseDinar(`x${'da'.repeat(5_000)}x`)).toThrow(MoneyError);
  });

  it('rejects unsafe magnitudes', () => {
    expect(() => parseDinar('9'.repeat(20))).toThrow(MoneyError);
  });
});
