import { expect, it } from 'vitest';
import { advance, goTo, isForgotten, readClock, remaining, startClock, togglePause } from './clock';

const MIN = 60_000;
const HOUR = 60 * MIN;
const levels = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ small: 25 * (i + 1), big: 50 * (i + 1), retire: [] }));
const start = (n = 10) => startClock(levels(n), 15, 0);

it('counts down and moves up a level on time', () => {
  const c = start();
  expect(remaining(c, 5 * MIN)).toBe(10 * MIN);
  expect(advance(c, 15 * MIN - 1)).toBe(c);
  expect(advance(c, 15 * MIN)).toMatchObject({ level: 1, endsAt: 30 * MIN });
});

it('catches up after the phone slept through several levels', () => {
  const c = advance(start(), 50 * MIN);
  expect(c.level).toBe(3);
  expect(remaining(c, 50 * MIN)).toBe(10 * MIN);
});

it('stops at the last level', () => {
  const c = advance(start(3), 500 * MIN);
  expect(c.level).toBe(2);
  expect(remaining(c, 500 * MIN)).toBe(0);
});

it('loses no time while paused', () => {
  const paused = togglePause(start(), 5 * MIN);
  expect(advance(paused, 90 * MIN)).toBe(paused);
  const resumed = togglePause(paused, 90 * MIN);
  expect(remaining(resumed, 91 * MIN)).toBe(9 * MIN);
});

it('gives a level its full time when the host jumps to it', () => {
  expect(remaining(goTo(start(), 4, 3 * MIN), 3 * MIN)).toBe(15 * MIN);
  const paused = goTo(togglePause(start(), MIN), 1, 2 * MIN);
  expect(paused.left).toBe(15 * MIN);
});

it('is forgotten half a day after the last level, unless the host paused it', () => {
  const c = start(4); // ends after an hour
  expect(isForgotten(c, 12 * HOUR)).toBe(false);
  expect(isForgotten(c, 13 * HOUR + 1)).toBe(true);
  expect(isForgotten(advance(c, 13 * HOUR + 1), 13 * HOUR + 1)).toBe(true);
  expect(readClock(JSON.stringify(c), 13 * HOUR + 1)).toBeNull();
  expect(readClock(JSON.stringify(togglePause(c, MIN)), 99 * HOUR)).not.toBeNull();
});

it('reads back only a clock that makes sense', () => {
  const c = start();
  c.levels[3].retire = ['white'];
  expect(readClock(JSON.stringify(c), 0)).toEqual(c);
  const broken = (patch: object) => JSON.stringify({ ...c, ...patch });
  for (const bad of [
    null,
    '',
    '{}',
    'null',
    'nope',
    broken({ level: 99 }),
    broken({ left: undefined }),
    broken({ endsAt: '1' }),
    broken({ minutes: 0 }),
    broken({ levels: undefined }),
    broken({ levels: [] }),
    broken({ level: 0, levels: [null] }),
    broken({ level: 0, levels: [{ small: 1, big: 2 }] }),
    broken({ level: 0, levels: [{ small: '<b>', big: 2, retire: [] }] }),
    broken({ level: 0, levels: [{ small: 1, big: 2, retire: ['teal'] }] }),
  ]) {
    expect(readClock(bad, 0)).toBeNull();
  }
});
