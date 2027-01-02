import { bestDeal, CASH_TASTE, POINT_TASTE, type Deal } from './deal';
import { tournamentLevels } from './blinds';
import { cashWorths, pointWorths } from './worths';
import type { Answer, Chip, Plan, Setup } from './types';

export type { Answer, Chip, Game, Level, Pile, Plan, Setup } from './types';

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 12;

/** Big blinds per stack that give everyone room to play. */
const COMFORTABLE_DEPTH = 100;
const DEPTH_RANGE = [20, 400];
const MAX_COLOURS = 5;

const STACKS = [
  50, 100, 150, 200, 250, 300, 400, 500, 600, 800, 1000, 1500, 2000, 2500, 3000, 4000, 5000, 8000,
  10000, 15000, 20000, 25000, 30000, 40000, 50000, 100000,
];

interface Candidate {
  chips: Chip[];
  values: number[];
  deal: Deal;
  cost: number;
}

/** Every choice of colors to play with, and what skipping the others costs. */
function colorSets(chips: Chip[]): { chips: Chip[]; skipped: number }[] {
  const out: { chips: Chip[]; skipped: number }[] = [];
  for (let mask = 1; mask < 1 << chips.length; mask++) {
    const picked = chips.filter((_, i) => mask & (1 << i));
    if (picked.length > MAX_COLOURS) continue;
    const last = chips.indexOf(picked[picked.length - 1]);
    // leaving out the big end of a case is normal; a hole in the middle looks odd
    out.push({ chips: picked, skipped: last + 1 - picked.length });
  }
  return out;
}

/** The case as it can be dealt: colors everyone can have one of, smallest value first. */
function playable(setup: Setup): Chip[] {
  const chips = setup.chips.filter((c) => c.count >= setup.players);
  const marked = chips.length > 0 && chips.every((c) => c.mark !== null);
  if (!marked) return chips.map((c) => ({ ...c, mark: null }));
  // two colors with the same number are the same chip to the table; keep the bigger pile
  const byMark = new Map<number, Chip>();
  for (const c of chips) {
    const seen = byMark.get(c.mark!);
    if (!seen || c.count > seen.count) byMark.set(c.mark!, c);
  }
  return [...byMark.values()].sort((a, b) => a.mark! - b.mark!);
}

function depthCost(stack: number, smallest: number): number {
  return Math.abs(Math.log2(stack / (smallest * 2) / COMFORTABLE_DEPTH)) * 6;
}

function candidates(setup: Setup, chips: Chip[]): Candidate[] {
  const cash = setup.game === 'cash';
  const taste = cash ? CASH_TASTE : POINT_TASTE;
  const out: Candidate[] = [];
  const best = new Map<number, number>(); // cost of the best exact deal per smallest chip
  for (const set of colorSets(chips)) {
    const marks = set.chips.map((c) => c.mark);
    const caps = set.chips.map((c) => Math.floor(c.count / setup.players));
    for (const w of cash ? cashWorths(marks, setup.minUnit) : pointWorths(marks)) {
      const most = w.values.reduce((sum, v, i) => sum + v * caps[i], 0);
      for (const target of cash ? [setup.buyIn] : STACKS) {
        if (!cash && (target > most || target % w.values[0] !== 0)) continue;
        const depth = target / (w.values[0] * 2);
        if (!cash && (depth < DEPTH_RANGE[0] || depth > DEPTH_RANGE[1])) continue;
        if (w.values[w.values.length - 1] > target) continue;
        // a deal never costs less than zero, so this one cannot win
        const fixed = w.awkward + set.skipped * 2;
        const record = best.get(w.values[0]) ?? Infinity;
        if (fixed + depthCost(target, w.values[0]) >= record) continue;
        const deal = bestDeal(w.values, caps, target, taste);
        if (!deal || (!cash && deal.stack !== target)) continue;
        const cost = deal.cost + fixed + depthCost(deal.stack, w.values[0]);
        if (deal.stack === target) best.set(w.values[0], Math.min(record, cost));
        out.push({ chips: set.chips, values: w.values, deal, cost });
      }
    }
  }
  return out;
}

/** How many more buy-ins the case can hand out, biggest chips first. */
function countRebuys(worths: number[], left: number[], stack: number): number {
  const spare = [...left];
  for (let n = 0; ; n++) {
    let rest = stack;
    for (let i = worths.length - 1; i >= 0; i--) {
      const take = Math.min(spare[i], Math.floor(rest / worths[i]));
      spare[i] -= take;
      rest -= take * worths[i];
    }
    if (rest > 0) return n;
  }
}

function toPlan(setup: Setup, c: Candidate): Plan {
  const piles = c.chips.map((chip, i) => ({
    color: chip.color,
    mark: chip.mark,
    worth: c.values[i],
    each: c.deal.counts[i],
    left: chip.count - c.deal.counts[i] * setup.players,
  }));
  const used = new Set(piles.map((p) => p.color));
  const tournament =
    setup.game === 'tournament'
      ? tournamentLevels(piles, c.deal.stack * setup.players, setup.hours)
      : null;
  return {
    piles,
    unused: setup.chips.filter((chip) => chip.count > 0 && !used.has(chip.color)),
    stack: c.deal.stack,
    chipsEach: piles.reduce((n, p) => n + p.each, 0),
    small: piles[0].worth,
    big: piles[0].worth * 2,
    rebuys: tournament
      ? 0
      : countRebuys(
          piles.map((p) => p.worth),
          piles.map((p) => p.left),
          c.deal.stack,
        ),
    levels: tournament?.levels ?? [],
    minutesPerLevel: tournament?.minutes ?? 0,
  };
}

function bestPerBlind(all: Candidate[]): Candidate[] {
  const best = new Map<number, Candidate>();
  for (const c of all) {
    const seen = best.get(c.values[0]);
    if (!seen || c.cost < seen.cost) best.set(c.values[0], c);
  }
  return [...best.values()];
}

/** The split for this table, or null when the case has too few chips to deal at all. */
export function solve(setup: Setup): Answer | null {
  const all = candidates(setup, playable(setup));
  if (all.length === 0) return null;

  const cash = setup.game === 'cash';
  const exact = all.filter((c) => !cash || c.deal.stack === setup.buyIn);
  if (exact.length === 0) {
    const miss = (c: Candidate) => Math.abs(c.deal.stack - setup.buyIn);
    const closest = all.reduce((a, b) =>
      miss(b) < miss(a) || (miss(b) === miss(a) && b.cost < a.cost) ? b : a,
    );
    const plan = toPlan(setup, closest);
    return { plan, choices: [plan], exact: false, maxPlayers: largestTable(setup) };
  }

  const ranked = bestPerBlind(exact).sort((a, b) => a.cost - b.cost);
  const asked = cash ? ranked.find((c) => c.values[0] === setup.smallBlind) : undefined;
  const offered = ranked
    .filter((c, i) => {
      const depth = c.deal.stack / (c.values[0] * 2);
      return i === 0 || (cash && depth >= DEPTH_RANGE[0] && depth <= DEPTH_RANGE[1]);
    })
    .slice(0, 3);
  // chips may already be out at these blinds, so they stay on offer while they can be dealt
  if (asked && !offered.includes(asked)) offered.splice(2, 1, asked);
  const choices = offered.sort((a, b) => a.values[0] - b.values[0]).map((c) => toPlan(setup, c));
  const picked = choices.find((p) => p.small === setup.smallBlind);
  return {
    plan: picked ?? choices.find((p) => p.small === ranked[0].values[0])!,
    choices,
    exact: true,
    maxPlayers: null,
  };
}

function largestTable(setup: Setup): number | null {
  for (let players = setup.players - 1; players >= MIN_PLAYERS; players--) {
    const smaller = { ...setup, players };
    if (candidates(smaller, playable(smaller)).some((c) => c.deal.stack === setup.buyIn)) {
      return players;
    }
  }
  return null;
}
