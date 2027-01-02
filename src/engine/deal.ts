// How many of each chip one player gets.

export interface Taste {
  /** Chips per player that feel right, as a range. */
  size: [min: number, max: number];
  /** How many of the smallest chip it takes to post blinds without asking for change. */
  small: [min: number, max: number];
}

export const CASH_TASTE: Taste = { size: [25, 40], small: [10, 20] };
export const POINT_TASTE: Taste = { size: [17, 30], small: [8, 12] };

export interface Deal {
  counts: number[];
  stack: number;
  /** Lower is better. */
  cost: number;
}

/** Nobody wants to count out more than this many of one color. */
const MOST_OF_ONE = 40;

/** 5, 10, 15 and 20 come off a rack by feel; 7 and 13 get counted twice. */
function countCost(n: number): number {
  if (n % 5 === 0 || n <= 4) return 0;
  return n % 2 === 0 ? 0.6 : 1.6;
}

function outside(n: number, [min, max]: [number, number], under: number, over: number): number {
  return n < min ? (min - n) * under : n > max ? (n - max) * over : 0;
}

export function dealCost(values: number[], counts: number[], stack: number, taste: Taste): number {
  let chips = 0;
  let cost = 0;
  for (let i = 0; i < counts.length; i++) {
    chips += counts[i];
    cost += countCost(counts[i]);
    if (i > 0) cost += Math.max(0, counts[i] - counts[i - 1]) * 0.35;
  }
  cost += outside(chips, taste.size, 0.9, 0.7);
  cost += outside(counts[0], taste.small, 1.5, 0.6);
  // the second chip does most of the betting
  if (counts.length > 1) cost += Math.max(0, 5 - counts[1]) * 1.5;
  // small chips should add up to one of the next, or they can never be swapped cleanly
  if (counts.length > 1 && (counts[0] * values[0]) % values[1] !== 0) cost += 1.5;
  const biggest = values[values.length - 1] / stack;
  if (biggest > 0.5) cost += 10;
  else if (biggest > 0.25) cost += 2;
  // three or four colors can be learned in one sentence
  cost += [0, 14, 6, 0, 0, 3, 7][counts.length] ?? 12;
  return cost;
}

/**
 * The best way to build `target` from `values`, at least one and at most `caps` of each.
 * If that is impossible, the closest stack. Null when a color has no chip to give.
 */
export function bestDeal(
  values: number[],
  caps: number[],
  target: number,
  taste: Taste,
): Deal | null {
  const top = caps.map((c) => Math.min(c, MOST_OF_ONE));
  if (top.some((c) => c < 1)) return null;

  const counts = new Array<number>(values.length).fill(1);
  const least: number[] = []; // value of one of each chip below i
  const most: number[] = []; // value of every chip below i
  let lo = 0;
  let hi = 0;
  for (let i = 0; i < values.length; i++) {
    least.push(lo);
    most.push(hi);
    lo += values[i];
    hi += values[i] * top[i];
  }

  let best: Deal | null = null;
  let bestMiss = Infinity;

  const visit = (i: number, rest: number): void => {
    if (i === 0) {
      const n = Math.max(1, Math.min(top[0], Math.round(rest / values[0])));
      const miss = Math.abs(rest - n * values[0]);
      if (miss > bestMiss) return;
      counts[0] = n;
      const stack = target - rest + n * values[0];
      const cost = dealCost(values, counts, stack, taste);
      if (miss < bestMiss || best === null || cost < best.cost) {
        best = { counts: [...counts], stack, cost };
        bestMiss = miss;
      }
      return;
    }
    // what this color must and may contribute for an exact stack
    const from = Math.ceil((rest - most[i]) / values[i]);
    const to = Math.floor((rest - least[i]) / values[i]);
    const first = Math.max(1, Math.min(top[i], from));
    const last = Math.max(first, Math.min(top[i], to));
    for (let n = first; n <= last; n++) {
      counts[i] = n;
      visit(i - 1, rest - n * values[i]);
    }
  };
  visit(values.length - 1, target);
  return best;
}
