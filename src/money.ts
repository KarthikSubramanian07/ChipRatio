import type { Game } from './engine';

export interface Currency {
  symbol: string;
  /** Sign for amounts below one unit, or null to write them as 0.50. */
  minor: string | null;
  /** The smallest amount people still pay with, in hundredths. */
  coin: number;
  /** Buy-ins people actually agree on, in the smallest unit. The third is the default. */
  buyIns: number[];
}

const whole = (...units: number[]) => units.map((n) => n * 100);

export const CURRENCIES: Record<string, Currency> = {
  USD: { symbol: '$', minor: '¢', coin: 1, buyIns: whole(5, 10, 20, 40, 50, 100) },
  EUR: { symbol: '€', minor: 'c', coin: 1, buyIns: whole(5, 10, 20, 40, 50, 100) },
  GBP: { symbol: '£', minor: 'p', coin: 1, buyIns: whole(5, 10, 20, 40, 50, 100) },
  INR: { symbol: '₹', minor: null, coin: 100, buyIns: whole(100, 200, 500, 1000, 2000, 5000) },
  JPY: { symbol: '¥', minor: null, coin: 100, buyIns: whole(500, 1000, 2000, 3000, 5000, 10000) },
  BRL: { symbol: 'R$', minor: null, coin: 25, buyIns: whole(20, 50, 100, 200, 300, 500) },
};

export const MAX_BUY_IN = 10_000_000;

const number = new Intl.NumberFormat('en-US');

export function money(amount: number, code: string): string {
  const { symbol, minor } = CURRENCIES[code];
  if (minor && amount < 100) return `${amount}${minor}`;
  const units = Math.floor(amount / 100);
  const rest = amount % 100;
  return `${symbol}${number.format(units)}${rest ? `.${String(rest).padStart(2, '0')}` : ''}`;
}

export function amount(value: number, game: Game, code: string): string {
  return game === 'cash' ? money(value, code) : number.format(value);
}

/**
 * Cents from what a person typed, or null when it is not an amount. Both 1,000.50 and
 * 1.000,50 work: the last separator is a decimal point only before one or two digits.
 */
export function parseMoney(text: string): number | null {
  const clean = text
    .replace(/[.,](?!\d)/g, '')
    .replace(/[^\d.,]/g, '')
    .replace(/[.,](?=.*[.,]|\d{3})/g, '')
    .replace(',', '.');
  const value = Math.round(Number.parseFloat(clean) * 100);
  return value > 0 ? value : null;
}

const EURO_REGIONS = 'AT BE CY DE EE ES FI FR GR HR IE IT LT LU LV MT NL PT SI SK'.split(' ');
const REGIONS: Record<string, string> = { GB: 'GBP', IN: 'INR', JP: 'JPY', BR: 'BRL' };

export function localCurrency(locale: string): string {
  const region = locale.split('-').find((part) => /^[A-Z]{2}$/.test(part)) ?? '';
  return REGIONS[region] ?? (EURO_REGIONS.includes(region) ? 'EUR' : 'USD');
}
