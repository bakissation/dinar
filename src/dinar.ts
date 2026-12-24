import { MoneyError } from './errors.js';
import { parseDinar } from './parse.js';
import { formatDinar, type FormatOptions } from './format.js';
import { dinarInWords, type WordsOptions } from './words.js';
import { divide, toFraction } from './exact.js';
import type { RoundingMode } from './types.js';

function assertCentimes(centimes: number): number {
  if (!Number.isFinite(centimes)) {
    throw new MoneyError('Centimes must be a finite number', 'NOT_FINITE');
  }
  if (!Number.isInteger(centimes)) {
    throw new MoneyError('Centimes must be a whole number (no fractional centime)', 'NOT_INTEGER');
  }
  if (!Number.isSafeInteger(centimes)) {
    throw new MoneyError('Amount is too large to represent safely', 'OVERFLOW');
  }
  return centimes === 0 ? 0 : centimes; // never -0
}

function assertFinite(value: number): void {
  if (!Number.isFinite(value)) {
    throw new MoneyError('Factor must be a finite number', 'INVALID_INPUT');
  }
}

/**
 * An immutable Algerian Dinar (DZD) amount, stored as an integer number of
 * centimes (1 DA = 100 centimes). All arithmetic stays in integer space, so it
 * never accumulates floating-point error. Single-currency by design — no FX.
 */
export class Dinar {
  readonly #centimes: number;

  private constructor(centimes: number) {
    this.#centimes = centimes;
  }

  /** Build from an integer number of centimes (1 DA = 100 centimes). */
  static fromCentimes(centimes: number): Dinar {
    return new Dinar(assertCentimes(centimes));
  }

  static #fromBigInt(centimes: bigint): Dinar {
    const limit = BigInt(Number.MAX_SAFE_INTEGER);
    if (centimes > limit || centimes < -limit) {
      throw new MoneyError('Amount is too large to represent safely', 'OVERFLOW');
    }
    return new Dinar(Number(centimes));
  }

  /** Build from an amount in dinars (e.g. `5000`, `806.5`), taken as it is written. */
  static fromDinars(dinars: number): Dinar {
    if (!Number.isFinite(dinars)) {
      throw new MoneyError('Amount must be a finite number', 'NOT_FINITE');
    }
    const { numerator, denominator } = toFraction(dinars);
    return Dinar.#fromBigInt(divide(numerator * 100n, denominator, 'half-up'));
  }

  /** Parse a human-written amount (`"1 234,56"`, `"5000 DA"`, …). */
  static fromString(value: string): Dinar {
    return new Dinar(parseDinar(value));
  }

  /** A zero amount. */
  static zero(): Dinar {
    return new Dinar(0);
  }

  /** Sum a list of amounts; an empty list yields zero. Only the total has to be in range. */
  static sum(amounts: Dinar[]): Dinar {
    return Dinar.#fromBigInt(amounts.reduce((total, amount) => total + BigInt(amount.#centimes), 0n));
  }

  /** Integer centimes — also exactly the minor-units value SATIM expects. */
  get centimes(): number {
    return this.#centimes;
  }

  /** Integer centimes (alias of {@link Dinar.centimes}). */
  toCentimes(): number {
    return this.#centimes;
  }

  /** Decimal dinars (lossy `number`; use for display/interop only). */
  toDinars(): number {
    return this.#centimes / 100;
  }

  add(other: Dinar): Dinar {
    return Dinar.fromCentimes(this.#centimes + other.#centimes);
  }

  subtract(other: Dinar): Dinar {
    return Dinar.fromCentimes(this.#centimes - other.#centimes);
  }

  #scale(numerator: bigint, denominator: bigint, rounding: RoundingMode): Dinar {
    return Dinar.#fromBigInt(divide(BigInt(this.#centimes) * numerator, denominator, rounding));
  }

  /**
   * Multiply by a scalar, rounding any fractional centime (default `half-up`).
   * The factor is taken as it is written and the product is exact before it is rounded.
   */
  multiply(factor: number, rounding: RoundingMode = 'half-up'): Dinar {
    assertFinite(factor);
    const { numerator, denominator } = toFraction(factor);
    return this.#scale(numerator, denominator, rounding);
  }

  /**
   * Multiply by `numerator / denominator`, both whole numbers, for a ratio that no
   * decimal holds.
   *
   * @example
   * total.multiplyRatio(100, 119) // the amount before 19% VAT
   */
  multiplyRatio(
    numerator: number,
    denominator: number,
    rounding: RoundingMode = 'half-up',
  ): Dinar {
    if (!Number.isSafeInteger(numerator) || !Number.isSafeInteger(denominator)) {
      throw new MoneyError('A ratio takes two whole numbers', 'INVALID_INPUT');
    }
    if (denominator === 0) {
      throw new MoneyError('The denominator must not be zero', 'INVALID_INPUT');
    }
    const sign = denominator < 0 ? -1n : 1n;
    return this.#scale(BigInt(numerator) * sign, BigInt(denominator) * sign, rounding);
  }

  /** Take a percentage of this amount, e.g. `.percentage(19)` for 19% VAT. */
  percentage(percent: number, rounding: RoundingMode = 'half-up'): Dinar {
    assertFinite(percent);
    const { numerator, denominator } = toFraction(percent);
    return this.#scale(numerator, denominator * 100n, rounding);
  }

  /**
   * Split this amount across `weights`, distributing the leftover centime(s)
   * so the parts sum back to exactly the original — no money is created or lost.
   * Weights are taken as they are written: pass `[5, 1]`, not `[5 / 6, 1 / 6]`.
   *
   * @example
   * Dinar.fromCentimes(100).allocate([1, 1, 1]) // 34 + 33 + 33 centimes
   */
  allocate(weights: number[]): Dinar[] {
    if (weights.length === 0) {
      throw new MoneyError('allocate requires at least one weight', 'INVALID_INPUT');
    }
    for (const w of weights) {
      if (!Number.isFinite(w) || w < 0) {
        throw new MoneyError('weights must be non-negative finite numbers', 'INVALID_INPUT');
      }
    }
    const fractions = weights.map(toFraction);
    // Every denominator is a power of ten, so the largest is a multiple of the others.
    const common = fractions.reduce((max, f) => (f.denominator > max ? f.denominator : max), 1n);
    const parts = fractions.map((f) => f.numerator * (common / f.denominator));
    const total = parts.reduce((a, b) => a + b, 0n);
    if (total === 0n) {
      throw new MoneyError('weights must sum to a positive value', 'INVALID_INPUT');
    }

    const amount = BigInt(this.#centimes);
    const shares = parts.map((part) => (amount * part) / total);
    // Fewer centimes are left over than there are shares.
    const remainder = Number(amount - shares.reduce((a, b) => a + b, 0n));
    const step = remainder >= 0 ? 1n : -1n;
    for (let i = 0; i < Math.abs(remainder); i++) {
      shares[i]! += step;
    }
    return shares.map((c) => Dinar.#fromBigInt(c));
  }

  /** Split into `parts` equal shares, distributing any remainder so they sum back exactly. */
  split(parts: number): Dinar[] {
    if (!Number.isInteger(parts) || parts < 1) {
      throw new MoneyError('split requires a positive integer number of parts', 'INVALID_INPUT');
    }
    return this.allocate(new Array(parts).fill(1));
  }

  negate(): Dinar {
    return Dinar.fromCentimes(-this.#centimes);
  }

  abs(): Dinar {
    return Dinar.fromCentimes(Math.abs(this.#centimes));
  }

  /** `-1` if less, `0` if equal, `1` if greater. */
  compare(other: Dinar): -1 | 0 | 1 {
    if (this.#centimes < other.#centimes) return -1;
    if (this.#centimes > other.#centimes) return 1;
    return 0;
  }

  equals(other: Dinar): boolean {
    return this.#centimes === other.#centimes;
  }

  greaterThan(other: Dinar): boolean {
    return this.#centimes > other.#centimes;
  }

  greaterThanOrEqual(other: Dinar): boolean {
    return this.#centimes >= other.#centimes;
  }

  lessThan(other: Dinar): boolean {
    return this.#centimes < other.#centimes;
  }

  lessThanOrEqual(other: Dinar): boolean {
    return this.#centimes <= other.#centimes;
  }

  isZero(): boolean {
    return this.#centimes === 0;
  }

  isPositive(): boolean {
    return this.#centimes > 0;
  }

  isNegative(): boolean {
    return this.#centimes < 0;
  }

  /** Localized string, e.g. `"1 234,56 DA"`. */
  format(options?: FormatOptions): string {
    return formatDinar(this.#centimes, options);
  }

  /** In words, e.g. `"mille deux cents dinars et quatre-vingts centimes"`. */
  inWords(options?: WordsOptions): string {
    return dinarInWords(this.#centimes, options);
  }

  toString(): string {
    return this.format();
  }

  /** Serializes as integer centimes, so `JSON.parse` round-trips via `fromCentimes`. */
  toJSON(): number {
    return this.#centimes;
  }
}
