import { describe, it, expect } from 'vitest';
import { Dinar, MoneyError, type RoundingMode } from '../src/index.js';

describe('Dinar construction', () => {
  it('builds from centimes', () => {
    expect(Dinar.fromCentimes(80650).centimes).toBe(80650);
  });

  it('builds from dinars without float drift', () => {
    expect(Dinar.fromDinars(806.5).centimes).toBe(80650);
    expect(Dinar.fromDinars(5000).centimes).toBe(500000);
    expect(Dinar.fromDinars(0.1).add(Dinar.fromDinars(0.2)).centimes).toBe(30);
  });

  it('builds from numbers that JavaScript writes with an exponent', () => {
    expect(Dinar.fromDinars(1e-7).centimes).toBe(0);
    expect(() => Dinar.fromDinars(1e21)).toThrow(expect.objectContaining({ code: 'OVERFLOW' }));
  });

  it('builds from strings', () => {
    expect(Dinar.fromString('1 234,56').centimes).toBe(123456);
  });

  it('exposes zero', () => {
    expect(Dinar.zero().isZero()).toBe(true);
  });

  it('has one zero', () => {
    const zeros = [
      Dinar.fromCentimes(-0),
      Dinar.fromDinars(-0),
      Dinar.fromString('-0,00'),
      Dinar.zero().negate(),
      Dinar.fromCentimes(-1).multiply(0.1),
      ...Dinar.fromCentimes(-1).allocate([1, 1]).slice(1),
    ];
    for (const zero of zeros) expect(Object.is(zero.centimes, 0)).toBe(true);
  });

  it('rejects non-integer / non-finite centimes', () => {
    expect(() => Dinar.fromCentimes(1.5)).toThrow(MoneyError);
    expect(() => Dinar.fromCentimes(Number.NaN)).toThrow(MoneyError);
    expect(() => Dinar.fromCentimes(Number.POSITIVE_INFINITY)).toThrow(MoneyError);
    expect(() => Dinar.fromDinars(Number.NaN)).toThrow(MoneyError);
  });

  it('tags errors with a stable code', () => {
    try {
      Dinar.fromCentimes(1.5);
    } catch (e) {
      expect((e as MoneyError).code).toBe('NOT_INTEGER');
    }
  });
});

describe('Dinar conversions', () => {
  it('reports centimes and dinars', () => {
    const d = Dinar.fromDinars(806.5);
    expect(d.toCentimes()).toBe(80650);
    expect(d.toDinars()).toBe(806.5);
  });

  it('serializes to centimes via toJSON', () => {
    const d = Dinar.fromCentimes(80650);
    expect(JSON.stringify({ price: d })).toBe('{"price":80650}');
  });
});

describe('Dinar arithmetic', () => {
  it('adds and subtracts', () => {
    expect(Dinar.fromDinars(100).add(Dinar.fromDinars(50)).centimes).toBe(15000);
    expect(Dinar.fromDinars(100).subtract(Dinar.fromDinars(150)).centimes).toBe(-5000);
  });

  it('multiplies with half-up rounding by default', () => {
    expect(Dinar.fromCentimes(100).multiply(0.125).centimes).toBe(13);
    expect(Dinar.fromCentimes(-100).multiply(0.125).centimes).toBe(-13);
  });

  it('honors rounding modes', () => {
    expect(Dinar.fromCentimes(100).multiply(0.125, 'floor').centimes).toBe(12);
    expect(Dinar.fromCentimes(100).multiply(0.125, 'ceil').centimes).toBe(13);
    expect(Dinar.fromCentimes(100).multiply(0.125, 'half-even').centimes).toBe(12);
    expect(Dinar.fromCentimes(100).multiply(0.375, 'half-even').centimes).toBe(38);
  });

  it('computes percentages (VAT)', () => {
    expect(Dinar.fromDinars(1000).percentage(19).centimes).toBe(19000);
    expect(Dinar.fromDinars(1000).percentage(9).centimes).toBe(9000);
  });

  it('negates and absolutes', () => {
    expect(Dinar.fromCentimes(-500).negate().centimes).toBe(500);
    expect(Dinar.fromCentimes(-500).abs().centimes).toBe(500);
  });

  it('rejects non-finite factors', () => {
    expect(() => Dinar.fromCentimes(100).multiply(Number.NaN)).toThrow(MoneyError);
    expect(() => Dinar.fromCentimes(100).percentage(Number.POSITIVE_INFINITY)).toThrow(MoneyError);
  });

  it('keeps the centime that floating point loses', () => {
    expect(Dinar.fromCentimes(50).percentage(29).centimes).toBe(15);
    expect(Dinar.fromCentimes(-50).percentage(29).centimes).toBe(-15);
    expect(Dinar.fromCentimes(90).percentage(35).centimes).toBe(32);
    expect(Dinar.fromCentimes(400).percentage(25.875).centimes).toBe(104);
    expect(Dinar.fromCentimes(100).percentage(29, 'floor').centimes).toBe(29);
    expect(Dinar.fromCentimes(100).multiply(1.005).centimes).toBe(101);
    expect(Dinar.fromCentimes(100).multiply(1.1, 'ceil').centimes).toBe(110);
    expect(Dinar.fromCentimes(-100).multiply(1.1, 'floor').centimes).toBe(-110);
  });

  it('rounds every half at 29% up', () => {
    let wrong = 0;
    for (let centimes = 50; centimes <= 1_000_000; centimes += 100) {
      if (Dinar.fromCentimes(centimes).percentage(29).centimes !== (centimes * 29 + 50) / 100) wrong++;
    }
    expect(wrong).toBe(0);
  });

  it('reads very small and very large factors', () => {
    expect(Dinar.fromCentimes(1).multiply(1e-30, 'ceil').centimes).toBe(1);
    expect(Dinar.fromCentimes(1).multiply(1e15).centimes).toBe(1e15);
    for (const factor of [1e30, Number.MAX_VALUE]) {
      expect(() => Dinar.fromCentimes(99).multiply(factor)).toThrow('too large');
    }
  });
});

describe('Dinar.multiplyRatio', () => {
  const ratio = (c: number, n: number, d: number, mode?: RoundingMode) =>
    Dinar.fromCentimes(c).multiplyRatio(n, d, mode).centimes;

  it('takes a ratio that no decimal holds', () => {
    expect(ratio(12000, 100, 119)).toBe(10084);
    expect(ratio(999999999999994, 100, 119)).toBe(840336134453776);
    expect(ratio(100, 2, 3)).toBe(67);
  });

  it('honors rounding modes and signs', () => {
    expect([ratio(1, 1, 2), ratio(-1, 1, 2)]).toEqual([1, -1]);
    expect([ratio(1, 1, 2, 'half-even'), ratio(3, 1, 2, 'half-even')]).toEqual([0, 2]);
    expect([ratio(-1, 1, 2, 'floor'), ratio(-1, 1, 2, 'ceil')]).toEqual([-1, 0]);
    expect([ratio(1, 1, -2), ratio(1, -1, -2)]).toEqual([-1, 1]);
  });

  it('rejects what is not a ratio of whole numbers', () => {
    for (const [n, d] of [[1, 0], [1.5, 2], [1, 2.5], [Number.NaN, 1], [1, 2 ** 53]] as const) {
      expect(() => ratio(100, n, d)).toThrow(MoneyError);
    }
    expect(() => ratio(Number.MAX_SAFE_INTEGER, 2, 1)).toThrow(MoneyError);
  });
});

describe('Dinar.allocate', () => {
  it('splits without losing a centime', () => {
    const parts = Dinar.fromCentimes(100).allocate([1, 1, 1]);
    expect(parts.map((p) => p.centimes)).toEqual([34, 33, 33]);
    const sum = parts.reduce((a, p) => a.add(p), Dinar.zero());
    expect(sum.centimes).toBe(100);
  });

  it('respects weights', () => {
    const parts = Dinar.fromCentimes(1000).allocate([1, 3]);
    expect(parts.map((p) => p.centimes)).toEqual([250, 750]);
  });

  it('handles negative totals', () => {
    const parts = Dinar.fromCentimes(-100).allocate([1, 1, 1]);
    expect(parts.reduce((a, p) => a + p.centimes, 0)).toBe(-100);
  });

  it('gives each share its exact part', () => {
    const shares = (centimes: number, weights: number[]) =>
      Dinar.fromCentimes(centimes).allocate(weights).map((p) => p.centimes);
    expect(shares(6, [1.1, 2.2, 3.3])).toEqual([1, 2, 3]);
    expect(shares(2, [0.1, 0.2, 0.3])).toEqual([1, 0, 1]);
    expect(shares(999999999999685, [333, 667])).toEqual([332999999999896, 666999999999789]);
    expect(shares(1, [0, 1, 1])).toEqual([1, 0, 0]);
  });

  it('rejects bad weights', () => {
    expect(() => Dinar.fromCentimes(100).allocate([])).toThrow(MoneyError);
    expect(() => Dinar.fromCentimes(100).allocate([0, 0])).toThrow(MoneyError);
    expect(() => Dinar.fromCentimes(100).allocate([-1, 2])).toThrow(MoneyError);
  });
});

describe('Dinar.sum', () => {
  it('sums a list of amounts', () => {
    const total = Dinar.sum([Dinar.fromCentimes(100), Dinar.fromCentimes(200), Dinar.fromCentimes(300)]);
    expect(total.centimes).toBe(600);
  });

  it('only asks the total to be in range', () => {
    const max = Dinar.fromCentimes(Number.MAX_SAFE_INTEGER);
    const one = Dinar.fromCentimes(1);
    expect(Dinar.sum([max, one, one.negate()]).equals(max)).toBe(true);
    expect(() => Dinar.sum([max, one])).toThrow(MoneyError);
  });

  it('returns zero for an empty list', () => {
    expect(Dinar.sum([]).isZero()).toBe(true);
  });
});

describe('Dinar.split', () => {
  it('splits into equal parts with no lost centime', () => {
    const parts = Dinar.fromCentimes(100).split(3);
    expect(parts.map((p) => p.centimes)).toEqual([34, 33, 33]);
    expect(Dinar.sum(parts).centimes).toBe(100);
  });

  it('split(1) returns the whole amount', () => {
    expect(Dinar.fromCentimes(100).split(1).map((p) => p.centimes)).toEqual([100]);
  });

  it('rejects non-positive or non-integer parts', () => {
    expect(() => Dinar.fromCentimes(100).split(0)).toThrow(MoneyError);
    expect(() => Dinar.fromCentimes(100).split(-2)).toThrow(MoneyError);
    expect(() => Dinar.fromCentimes(100).split(1.5)).toThrow(MoneyError);
  });
});

describe('Dinar comparisons', () => {
  const a = Dinar.fromCentimes(100);
  const b = Dinar.fromCentimes(200);

  it('compares', () => {
    expect(a.compare(b)).toBe(-1);
    expect(b.compare(a)).toBe(1);
    expect(a.compare(Dinar.fromCentimes(100))).toBe(0);
  });

  it('answers ordering predicates', () => {
    expect(a.lessThan(b)).toBe(true);
    expect(b.greaterThan(a)).toBe(true);
    expect(a.lessThanOrEqual(Dinar.fromCentimes(100))).toBe(true);
    expect(a.greaterThanOrEqual(Dinar.fromCentimes(100))).toBe(true);
    expect(a.equals(Dinar.fromCentimes(100))).toBe(true);
  });

  it('answers sign predicates', () => {
    expect(Dinar.fromCentimes(1).isPositive()).toBe(true);
    expect(Dinar.fromCentimes(-1).isNegative()).toBe(true);
    expect(Dinar.zero().isZero()).toBe(true);
  });
});
