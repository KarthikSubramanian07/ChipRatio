// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { loadState } from '../state';
import { mountApp } from './app';
import { button, fakeDialogs, text } from './testing';

fakeDialogs();

const MIN = 60_000;
const KEY = 'chipratio.clock';
const root = document.createElement('div');
const tones = vi.fn();
const open = (hash: string) => mountApp(root, loadState(hash, 'en-US'));
const otherTab = (value: string | null) => {
  if (value === null) localStorage.removeItem(KEY);
  else localStorage.setItem(KEY, value);
  dispatchEvent(new StorageEvent('storage', { key: KEY, newValue: value }));
};
/** Moves the clock on until its text appears. */
const waitFor = (words: string) => {
  for (let i = 0; i < 40 && !text('.clock').includes(words); i++) vi.advanceTimersByTime(MIN);
};

beforeEach(() => {
  vi.useFakeTimers();
  tones.mockClear();
  vi.stubGlobal(
    'AudioContext',
    class {
      currentTime = 0;
      destination = {};
      resume = vi.fn();
      close = vi.fn();
      createGain = () => ({
        connect: vi.fn(),
        gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
      });
      createOscillator = () => ({
        frequency: {},
        connect: () => ({ connect: vi.fn() }),
        start: tones,
        stop: vi.fn(),
      });
    },
  );
  localStorage.clear();
  document.body.replaceChildren(root);
  open('#g=tournament&p=6&h=3');
  button('Start the clock').click();
});

afterEach(() => {
  button('End the clock')?.click();
  vi.useRealTimers();
});

it('keeps its own levels when the table changes, until the host ends it', () => {
  button('Next level').click();
  button('Done').click();
  for (const hash of [
    '#g=tournament&p=12&h=1',
    '#g=cash&p=6&b=2000',
    '#g=tournament&p=12&c=white-5',
  ]) {
    open(hash);
    button('Back to the clock').click();
    expect(text('.clock-blinds')).toBe('50 / 100');
    button('Done').click();
  }
  open('#g=tournament&p=6&h=1');
  button('Back to the clock').click();
  button('End the clock').click();
  button('Start the clock').click();
  expect(text('.clock-level')).toBe('Level 1');
});

it('hands focus on when the clock button goes away', () => {
  button('Done').click();
  open('#g=cash&p=6&b=2000');
  button('Back to the clock').click();
  // what a real dialog does on closing
  document.querySelector('dialog')!.addEventListener('close', () => {
    button('Back to the clock').focus();
  });
  button('End the clock').click();
  expect(document.activeElement).toBe(button('Count a stack'));
});

it('says what to trade in for as long as the level lasts', () => {
  expect(text('.clock-trade')).toBe('');
  waitFor('then trade in white');
  waitFor('Trade in white now');
  expect(text('.clock-trade')).toBe('Trade in white now');
  expect(text('dialog [role="status"]')).toMatch(/^Blinds are now .* Trade in white now\.$/);
  vi.advanceTimersByTime(MIN);
  expect(text('.clock-trade')).toBe('Trade in white now');
});

it('says what to do when the last level runs out', () => {
  while (!button('Next level').disabled) button('Next level').click();
  expect(text('.clock-next')).toBe('Last level');
  vi.advanceTimersByTime(60 * MIN);
  expect(text('.clock-time')).toBe('0:00');
  expect(text('.clock-next')).toBe('Stay at these blinds until someone wins');
  expect(text('dialog [role="status"]')).toContain('until someone wins');
});

it('goes away by itself when the night is long over', () => {
  button('Done').click();
  vi.advanceTimersByTime(24 * 60 * MIN);
  expect(button('Start the clock')).toBeTruthy();
  expect(localStorage.getItem(KEY)).toBeNull();
});

it('chimes at a new level after the sheet is closed', () => {
  button('Done').click();
  expect(tones).not.toHaveBeenCalled();
  vi.advanceTimersByTime(61 * MIN);
  expect(tones).toHaveBeenCalled();
});

it('follows what another tab does', () => {
  const saved = JSON.parse(localStorage.getItem(KEY)!) as object;
  otherTab(JSON.stringify({ ...saved, level: 2 }));
  expect(text('.clock-level')).toBe('Level 3');
  otherTab(JSON.stringify({ ...saved, left: 90_000 }));
  expect(text('.clock-time')).toBe('1:30');
  expect(button('Resume')).toBeTruthy();
  otherTab(null);
  expect(document.querySelector('dialog')).toBeNull();
  expect(button('Start the clock')).toBeTruthy();
  otherTab(JSON.stringify(saved));
  expect(button('Back to the clock')).toBeTruthy();
});
