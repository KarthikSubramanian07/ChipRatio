// What a color can be worth.

/**
 * Chip values that work together at a real table: each one is a whole number of the one
 * before, so change is always possible, and every one is an amount people already say.
 */
const CASH_LADDERS = [
  [1, 5, 25, 100, 500],
  [5, 25, 100, 500, 2000, 10000],
  [10, 50, 100, 500, 2000, 10000],
  [25, 100, 500, 2000, 10000],
  [50, 100, 500, 2000, 10000],
  [100, 500, 2500, 10000, 50000],
  [500, 2500, 10000, 50000, 100000],
  [1000, 5000, 10000, 50000, 200000],
  [2500, 10000, 50000, 100000, 500000],
  [10000, 50000, 100000, 500000, 2000000],
  [50000, 100000, 500000, 2000000, 10000000],
];

const POINT_LADDERS = [
  [25, 100, 500, 1000, 5000, 25000],
  [5, 25, 100, 500, 1000, 5000],
  [100, 500, 1000, 5000, 25000],
  [1, 5, 25, 100, 500, 1000],
];

/** Printed numbers usually mean cents or whole dollars. Other readings need explaining. */
const READINGS: [factor: number, awkward: number][] = [
  [1, 0],
  [100, 0],
  [10, 3],
  [1000, 3],
  [5, 7],
  [20, 7],
  [50, 7],
  [2, 9],
  [25, 9],
  [10000, 9],
];

export interface Worths {
  /** One value per chosen chip, ascending. */
  values: number[];
  /** How much explaining these values need at the table; 0 is none. */
  awkward: number;
}

/** True for 1, 2, 5 and 25 followed by any zeros: amounts that exist as coins or notes. */
export function isCommonAmount(n: number): boolean {
  let m = n;
  while (m >= 10 && m % 10 === 0) m /= 10;
  return m === 1 || m === 2 || m === 5 || m === 25;
}

export function cashWorths(marks: (number | null)[], minUnit = 1): Worths[] {
  const usable = (v: number[]) => v[0] >= minUnit && v[0] % minUnit === 0;
  if (marks.some((m) => m === null)) {
    return CASH_LADDERS.filter((l) => l.length >= marks.length)
      .map((l) => ({ values: l.slice(0, marks.length), awkward: 0 }))
      .filter((w) => usable(w.values));
  }
  return READINGS.map(([factor, awkward]) => ({
    values: (marks as number[]).map((m) => m * factor),
    awkward,
  })).filter((w) => usable(w.values) && w.values.every(isCommonAmount));
}

export function pointWorths(marks: (number | null)[]): Worths[] {
  if (marks.some((m) => m === null)) {
    return POINT_LADDERS.filter((l) => l.length >= marks.length).map((l, i) => ({
      values: l.slice(0, marks.length),
      awkward: i * 2,
    }));
  }
  return [{ values: marks as number[], awkward: 0 }];
}
