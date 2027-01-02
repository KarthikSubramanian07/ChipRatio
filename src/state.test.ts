import { describe, expect, it } from 'vitest';
import { amount, localCurrency, money, parseMoney } from './money';
import { groupMessage } from './message';
import { solve } from './engine';
import { decode, encode, freshState } from './state';

describe('share links', () => {
  it('carry the whole table', () => {
    const cash = { ...freshState(), players: 9, buyIn: 2550, smallBlind: 25, currency: 'EUR' };
    cash.chips = [
      { color: 'pink', count: 0, mark: 5 },
      { color: 'black', count: 120, mark: null },
    ];
    expect(decode(encode(cash), freshState())).toEqual(cash);
    const night = { ...freshState(), game: 'tournament' as const, hours: 5 };
    expect(decode(encode(night), freshState())).toEqual(night);
  });

  it.each([
    '',
    'g=poker&p=99&b=-5&h=40&c=white-1e9&m=XXX',
    'p=1&c=teal-50&b=99999999999',
    'c=white-50_white-50&m=constructor&p=6.5',
    'c=__proto__-5&h=',
    '%E0%A4%A',
  ])('fall back to the base table when damaged: %s', (text) => {
    expect(decode(text, freshState())).toEqual(freshState());
  });

  it('read back what a tournament leaves out from the base', () => {
    const base = { ...freshState(), buyIn: 5000 };
    expect(decode('g=tournament&h=2', base)).toMatchObject({
      game: 'tournament',
      hours: 2,
      buyIn: 5000,
    });
  });
});

describe('money', () => {
  it('reads like a price tag', () => {
    expect([5, 50, 100, 250, 2000, 123400].map((n) => money(n, 'USD'))).toEqual([
      '5¢',
      '50¢',
      '$1',
      '$2.50',
      '$20',
      '$1,234',
    ]);
    expect(money(20, 'GBP')).toBe('20p');
    expect(money(50000, 'INR')).toBe('₹500');
    expect(money(50, 'BRL')).toBe('R$0.50');
    expect(amount(1500, 'tournament', 'USD')).toBe('1,500');
  });

  it('understands what people type', () => {
    expect(['25', '$25', '7.50', '7,50', '1,000', ' 20 '].map(parseMoney)).toEqual([
      2500, 2500, 750, 750, 100000, 2000,
    ]);
    expect(['', 'abc', '0', '-', '.'].map(parseMoney)).toEqual([null, null, null, null, null]);
  });

  it('reads thousands the way each country writes them', () => {
    expect(
      ['1.000', '10.000', '1,234.50', '1.234,50', '1.000.000', '1,00,000'].map(parseMoney),
    ).toEqual([100000, 1000000, 123450, 123450, 100000000, 10000000]);
    expect(['R$ 1.000,5', 'Rs. 50', '5.', '.50'].map(parseMoney)).toEqual([100050, 5000, 500, 50]);
  });

  it('guesses the currency from the region, not the language', () => {
    expect(['en-IN', 'en-GB', 'de-DE', 'en-US', 'en', 'zh-Hant-TW'].map(localCurrency)).toEqual([
      'INR',
      'GBP',
      'EUR',
      'USD',
      'USD',
      'USD',
    ]);
  });
});

it('writes a message that stands on its own in a group chat', () => {
  const s = freshState();
  expect(groupMessage(s, solve(s)!.plan)).toBe(
    [
      'Poker tonight: $20 buy-in, blinds 10¢/20¢',
      '',
      'Each of the 6 players gets 35 chips:',
      '20 × white (10¢)',
      '10 × red (50¢)',
      '3 × blue ($1)',
      '2 × green ($5)',
    ].join('\n'),
  );
  const t = { ...s, game: 'tournament' as const };
  expect(groupMessage(t, solve(t)!.plan)).toMatch(/go up every \d+ minutes\.$/);
});
