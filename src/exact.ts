import type { RoundingMode } from './types.js';

export interface Fraction {
  numerator: bigint;
  denominator: bigint;
}

/** The number as it is written: 0.29 is 29/100, not the binary fraction next to it. */
export function toFraction(value: number): Fraction {
  const [mantissa = '0', exponent = '0'] = value.toExponential().split('e');
  const [whole = '0', decimals = ''] = mantissa.split('.');
  const shift = Number(exponent) - decimals.length;
  const digits = BigInt(whole + decimals);
  return shift >= 0
    ? { numerator: digits * 10n ** BigInt(shift), denominator: 1n }
    : { numerator: digits, denominator: 10n ** BigInt(-shift) };
}

/** `numerator / denominator` as a whole number. The denominator is positive. */
export function divide(numerator: bigint, denominator: bigint, mode: RoundingMode): bigint {
  const floor = numerator / denominator - (numerator % denominator < 0n ? 1n : 0n);
  const twice = 2n * (numerator - floor * denominator);
  switch (mode) {
    case 'floor':
      return floor;
    case 'ceil':
      return twice === 0n ? floor : floor + 1n;
    case 'half-even':
      if (twice === denominator) return floor % 2n === 0n ? floor : floor + 1n;
      return twice < denominator ? floor : floor + 1n;
    case 'half-up':
    default:
      // Half away from zero, symmetric for positive and negative amounts.
      if (twice === denominator) return numerator > 0n ? floor + 1n : floor;
      return twice < denominator ? floor : floor + 1n;
  }
}
