// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import { loadState } from '../state';
import { mountApp } from './app';

// jsdom has no dialogs; these two lines are all the app needs of them
HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
HTMLDialogElement.prototype.close = function () {
  if (!this.open) return;
  this.open = false;
  this.dispatchEvent(new Event('close'));
};

const root = document.createElement('div');
const text = (selector: string) => document.querySelector(selector)?.textContent ?? '';
const button = (label: string) =>
  [...document.querySelectorAll('button')].find(
    (b) => b.textContent === label || b.getAttribute('aria-label') === label,
  )!;
const type = (selector: string, value: string) => {
  const input = document.querySelector<HTMLInputElement>(selector)!;
  input.value = value;
  input.dispatchEvent(new Event('input'));
};
const open = (hash = '') => mountApp(root, loadState(hash, 'en-US'));

beforeEach(() => {
  localStorage.clear();
  document.body.replaceChildren(root);
  open();
});

it('shows an answer before anything is touched', () => {
  expect(text('.sentence')).toBe('6 players, a cash game, $20 each, from a case of 500 chips.');
  expect(text('.headline')).toBe('Each player gets $20 in 35 chips');
  expect([...document.querySelectorAll('.pile')].map((p) => p.textContent)).toEqual([
    '×2010¢White',
    '×1050¢Red',
    '×3$1Blue',
    '×2$5Green',
  ]);
});

it('changes the answer with two taps and remembers it', () => {
  button('6 players').click();
  button('9').click();
  expect(document.querySelector('dialog')).toBeNull();
  expect(text('.sentence')).toContain('9 players');
  open();
  expect(text('.sentence')).toContain('9 players');
});

it('takes any buy-in and refuses nonsense', () => {
  button('$20 each').click();
  const form = document.querySelector('form')!;
  type('#buy-in', 'lots');
  form.dispatchEvent(new Event('submit', { cancelable: true }));
  expect(text('.error')).not.toBe('');
  type('#buy-in', '35');
  form.dispatchEvent(new Event('submit', { cancelable: true }));
  expect(text('.headline')).toContain('$35');
});

it('switches to a tournament with levels and a clock', () => {
  button('cash game').click();
  document.querySelectorAll<HTMLElement>('.choice')[1].click();
  expect(text('.sentence')).toContain('a tournament of about 3 hours');
  expect(text('.headline')).toContain('5,000');
  expect(document.querySelectorAll('.levels tbody tr').length).toBeGreaterThan(5);
  button('Start the clock').click();
  expect(text('.clock-blinds')).toBe('25 / 50');
  button('Next level').click();
  expect(text('.clock-blinds')).toBe('50 / 100');
  button('Done').click();
  expect(button('Back to the clock')).toBeTruthy();
});

it('edits the case, and calls an edited case by its size', () => {
  button('500 chips').click();
  type('[aria-label="White: how many"]', '200');
  expect(text('.sentence')).toContain('550 chips');
  type('[aria-label="White: how many"]', 'x');
  expect(text('.sentence')).toContain('550 chips');
  button('Remove Black').click();
  expect(text('.sentence')).toContain('500 chips');
  expect(button('Add Black')).toBeTruthy();
});

it('says when a printed number is not the price', () => {
  open('#g=cash&p=6&b=2000&c=white-150-1_red-150-5_blue-100-25_green-50-100');
  expect(text('.note')).toMatch(/a chip that says 1 counts as 10¢/);
});

it('explains a case that is too small', () => {
  open('#g=cash&p=12&c=white-5');
  expect(text('.headline')).toBe('Not enough chips to deal');
  expect(document.querySelector<HTMLElement>('.result')!.hidden).toBe(true);
});

it('adds up a stack at the end of the night', () => {
  button('Count a stack').click();
  type('#count-red', '13');
  type('#count-blue', '4');
  expect(text('.total')).toBe('$10.50');
});

it('copies a message with a link that opens the same table', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  button('6 players').click();
  button('4').click();
  button('Send to the group').click();
  await vi.waitFor(() => expect(writeText).toHaveBeenCalled());
  const link = String(writeText.mock.calls[0][0]).split('\n').at(-1)!;
  localStorage.clear();
  open(new URL(link).hash);
  expect(text('.sentence')).toContain('4 players');
});
