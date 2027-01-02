import { expect, it } from 'vitest';
import { advance, goTo, readClock, remaining, startClock, togglePause } from './clock';

const MIN = 60_000;

it('counts down and moves up a level on time', () => {
  const c = startClock(15, 0);
  expect(remaining(c, 5 * MIN)).toBe(10 * MIN);
  expect(advance(c, 15, 10, 15 * MIN - 1)).toBe(c);
  expect(advance(c, 15, 10, 15 * MIN)).toMatchObject({ level: 1, endsAt: 30 * MIN });
});

it('catches up after the phone slept through several levels', () => {
  const c = advance(startClock(15, 0), 15, 10, 50 * MIN);
  expect(c.level).toBe(3);
  expect(remaining(c, 50 * MIN)).toBe(10 * MIN);
});

it('stops at the last level', () => {
  const c = advance(startClock(15, 0), 15, 3, 500 * MIN);
  expect(c.level).toBe(2);
  expect(remaining(c, 500 * MIN)).toBe(0);
});

it('loses no time while paused', () => {
  const paused = togglePause(startClock(15, 0), 5 * MIN);
  expect(advance(paused, 15, 10, 90 * MIN)).toBe(paused);
  const resumed = togglePause(paused, 90 * MIN);
  expect(remaining(resumed, 91 * MIN)).toBe(9 * MIN);
});

it('gives a level its full time when the host jumps to it', () => {
  expect(remaining(goTo(startClock(15, 0), 4, 15, 3 * MIN), 3 * MIN)).toBe(15 * MIN);
  const paused = goTo(togglePause(startClock(15, 0), MIN), 1, 15, 2 * MIN);
  expect(paused.left).toBe(15 * MIN);
});

it('reads back only a clock that makes sense', () => {
  const c = startClock(15, 7);
  expect(readClock(JSON.stringify(c), 10)).toEqual(c);
  for (const bad of [
    null,
    '',
    '{}',
    'nope',
    '{"level":99,"left":null,"endsAt":1}',
    '{"level":0,"endsAt":1}',
  ]) {
    expect(readClock(bad, 10)).toBeNull();
  }
});
