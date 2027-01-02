// The tournament clock, kept apart from the screen so it can be tested and survives a reload.

export interface Clock {
  level: number;
  /** Milliseconds left in the level while paused; null while running. */
  left: number | null;
  /** When the running level ends, as a timestamp. */
  endsAt: number;
}

export function startClock(minutes: number, now: number): Clock {
  return { level: 0, left: null, endsAt: now + minutes * 60_000 };
}

export function remaining(c: Clock, now: number): number {
  return Math.max(0, c.left ?? c.endsAt - now);
}

/** Moves to the level that should be playing, however long the page was asleep. */
export function advance(c: Clock, minutes: number, levels: number, now: number): Clock {
  let { level, endsAt } = c;
  if (c.left !== null) return c;
  while (now >= endsAt && level < levels - 1) {
    level++;
    endsAt += minutes * 60_000;
  }
  return level === c.level ? c : { level, left: null, endsAt };
}

export function togglePause(c: Clock, now: number): Clock {
  return c.left === null
    ? { ...c, left: remaining(c, now) }
    : { ...c, left: null, endsAt: now + c.left };
}

export function goTo(c: Clock, level: number, minutes: number, now: number): Clock {
  const full = minutes * 60_000;
  return { level, left: c.left === null ? null : full, endsAt: now + full };
}

export function readClock(text: string | null, levels: number): Clock | null {
  try {
    const c = JSON.parse(text ?? '') as Partial<Clock>;
    const ok =
      Number.isInteger(c.level) &&
      c.level! >= 0 &&
      c.level! < levels &&
      Number.isFinite(c.endsAt) &&
      (c.left === null || Number.isFinite(c.left));
    return ok ? { level: c.level!, left: c.left!, endsAt: c.endsAt! } : null;
  } catch {
    return null;
  }
}
