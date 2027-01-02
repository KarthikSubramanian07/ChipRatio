// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import { loadState } from '../state';
import { mountApp } from './app';
import { button, fakeDialogs, text } from './testing';

fakeDialogs();

const root = document.createElement('div');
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
  expect(text('.error')).toBe('Type an amount, like 25.');
  type('#buy-in', '100,001');
  form.dispatchEvent(new Event('submit', { cancelable: true }));
  expect(text('.error')).toBe('That is too much. The most is $100,000.');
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

it('keeps what a chip is worth when someone joins late', () => {
  const small = '#g=cash&p=5&b=4000&m=USD&c=white-50_red-50_green-50_black-50';
  const worths = () => [...document.querySelectorAll('.pile-worth')].map((w) => w.textContent);
  open(small.replace('p=5', 'p=6'));
  expect(worths()[0]).toBe('25¢');
  open(small);
  const before = worths();
  expect(before[0]).toBe('10¢');
  button('5 players').click();
  button('6').click();
  expect(worths()).toEqual(before);
  expect(text('.note')).not.toContain('deal again');
  open();
  expect(worths()).toEqual(before);
});

it('says to deal again when the chips cannot keep their values', () => {
  open('#g=cash&p=6&b=2000&m=USD&c=white-50_red-50_green-50_black-50');
  const first = text('.pile-worth');
  button('6 players').click();
  button('12').click();
  expect(text('.pile-worth')).not.toBe(first);
  expect(text('.note')).toMatch(/^Chip values changed\. Collect and deal again\./);
  expect(text('[role="status"]')).toMatch(/^Chip values changed/);
  button('$20 each').click();
  button('$50').click();
  expect(text('.note')).not.toContain('deal again');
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

it('keeps the keyboard where it was while the case is edited', () => {
  const press = (label: string) => {
    button(label).focus();
    button(label).click();
    const now = document.activeElement!;
    return now.getAttribute('aria-label') ?? now.textContent;
  };
  button('500 chips').click();
  expect(press('300')).toBe('300');
  expect(press('Make Red worth less')).toBe('Make Red worth less');
  expect(press('Make Red worth less')).toBe('Make Red worth less'); // already at the top
  expect(press('Remove White')).toBe('Remove Green');
  expect(press('Remove Black')).toBe('Remove Green');
  expect(press('Remove Green')).toBe('Add Green'); // the last color has to stay
  for (let i = 0; i < 9; i++) {
    const swatch = document.querySelector<HTMLElement>('.swatch')!;
    swatch.focus();
    swatch.click();
    expect(document.activeElement).not.toBe(document.body);
  }
  expect(document.activeElement).toBe(button('Remove Gray'));
  while (!document.querySelector<HTMLButtonElement>('.remove')!.disabled) {
    document.querySelector<HTMLElement>('.remove')!.click();
  }
  expect(document.activeElement).not.toBe(document.body);
});

it('says when a printed number is not the price', () => {
  open('#g=cash&p=6&b=2000&c=white-150-1_red-150-5_blue-100-25_green-50-100');
  expect(text('.note')).toMatch(/a chip that says 1 counts as 10¢/);
});

it('tells the styles how long the amounts are, so that long ones shrink', () => {
  open('#g=cash&p=2&b=10000000&m=BRL&c=white-500_red-500_blue-500_green-500_black-500');
  const length = (selector: string) =>
    document.querySelector<HTMLElement>(selector)!.style.getPropertyValue('--length');
  expect(text('.headline strong')).toBe('R$100,000');
  expect(length('.headline strong')).toBe('9');
  expect(text('.pile:last-child .pile-worth')).toBe('R$20,000');
  expect(length('.piles')).toBe('8');
});

it('deals reais in coins, so a small buy-in still lasts', () => {
  open('#g=cash&p=6&b=2000&m=BRL');
  expect(text('.blinds [aria-pressed="true"]')).toContain('R$0.25 / R$0.50');
  expect(text('.note')).not.toContain('short');
});

it('warns about a stack that will not last', () => {
  open('#g=cash&p=6&b=1000&m=BRL');
  expect(text('.note')).toContain('quick game. Raise the buy-in or use more chips');
  open('#g=cash&p=6&b=500&m=USD&s=10');
  expect(text('.note')).toContain('quick game. Pick smaller blinds');
  open('#g=cash&p=6&b=2000&m=USD');
  expect(text('.note')).not.toContain('quick game');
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
