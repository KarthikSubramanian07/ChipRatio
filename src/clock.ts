// The tournament clock, kept apart from the screen so it can be tested and survives a reload.
// It carries its own levels, so changing the table never touches a game under way.

import type { Level } from './engine';
import { PAINTS } from './palette';

export interface Clock {
  levels: Level[];
  /** Minutes per level. */
  minutes: number;
  level: number;
  /** Milliseconds left in the level while paused; null while running. */
  left: number | null;
  /** When the running level ends, as a timestamp. */
  endsAt: number;
}

/** A clock still running this long after its last level belongs to a game that is over. */
const FORGET_AFTER = 12 * 3_600_000;

const full = (c: Clock) => c.minutes * 60_000;

export function startClock(levels: Level[], minutes: number, now: number): Clock {
  return { levels, minutes, level: 0, left: null, endsAt: now + minutes * 60_000 };
}

export function remaining(c: Clock, now: number): number {
  return Math.max(0, c.left ?? c.endsAt - now);
}

/** Moves to the level that should be playing, however long the page was asleep. */
export function advance(c: Clock, now: number): Clock {
  let { level, endsAt } = c;
  if (c.left !== null) return c;
  while (now >= endsAt && level < c.levels.length - 1) {
    level++;
    endsAt += full(c);
  }
  return level === c.level ? c : { ...c, level, endsAt };
}

export function togglePause(c: Clock, now: number): Clock {
  return c.left === null
    ? { ...c, left: remaining(c, now) }
    : { ...c, left: null, endsAt: now + c.left };
}

export function goTo(c: Clock, level: number, now: number): Clock {
  return { ...c, level, left: c.left === null ? null : full(c), endsAt: now + full(c) };
}

/** True once a running clock has been left alone for hours. A paused one waits for its host. */
export function isForgotten(c: Clock, now: number): boolean {
  const levelsToCome = c.levels.length - 1 - c.level;
  return c.left === null && now > c.endsAt + levelsToCome * full(c) + FORGET_AFTER;
}

const isCount = (n: unknown): n is number => Number.isSafeInteger(n) && (n as number) > 0;

function isLevel(l: Partial<Level> | null): boolean {
  return (
    isCount(l?.small) &&
    isCount(l.big) &&
    Array.isArray(l.retire) &&
    l.retire.every((color) => Object.hasOwn(PAINTS, color))
  );
}

/** A stored clock, or null when it is damaged or its game is long over. */
export function readClock(text: string | null, now: number): Clock | null {
  try {
    const c = JSON.parse(text ?? '') as Clock;
    const ok =
      Array.isArray(c.levels) &&
      c.levels.every(isLevel) &&
      isCount(c.minutes) &&
      Number.isInteger(c.level) &&
      c.level >= 0 &&
      c.level < c.levels.length &&
      Number.isFinite(c.endsAt) &&
      (c.left === null || Number.isFinite(c.left));
    return ok && !isForgotten(c, now) ? c : null;
  } catch {
    return null;
  }
}
