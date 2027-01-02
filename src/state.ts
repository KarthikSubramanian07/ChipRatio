import { MAX_PLAYERS, MIN_PLAYERS, type Chip, type Setup } from './engine';
import { PRESETS } from './cases';
import { CURRENCIES, localCurrency, MAX_BUY_IN } from './money';
import { PAINTS } from './palette';

export interface State extends Setup {
  currency: string;
}

export const HOURS = [1, 2, 3, 4, 5];
export const MAX_COUNT = 2000;
export const MAX_MARK = 1_000_000;
const KEY = 'chipratio.v2';

export function freshState(locale = 'en-US'): State {
  const currency = localCurrency(locale);
  return {
    game: 'cash',
    players: 6,
    buyIn: CURRENCIES[currency].buyIns[2],
    hours: 3,
    chips: PRESETS[1].chips.map((c) => ({ ...c })),
    smallBlind: null,
    currency,
  };
}

export function minUnit(currency: string): number {
  return CURRENCIES[currency].minor ? 1 : 100;
}

/** The whole table in a short string: it is the share link and the saved state. */
export function encode(s: State): string {
  const chips = s.chips.map((c) => `${c.color}-${c.count}${c.mark === null ? '' : `-${c.mark}`}`);
  const q = new URLSearchParams({ g: s.game, p: String(s.players), c: chips.join('_') });
  if (s.game === 'cash') {
    q.set('b', String(s.buyIn));
    q.set('m', s.currency);
    if (s.smallBlind !== null) q.set('s', String(s.smallBlind));
  } else {
    q.set('h', String(s.hours));
  }
  return q.toString();
}

function int(text: string | null | undefined, min: number, max: number): number | null {
  if (!text || !/^\d{1,9}$/.test(text)) return null;
  const n = Number(text);
  return n >= min && n <= max ? n : null;
}

function decodeChips(text: string | null): Chip[] | null {
  const chips: Chip[] = [];
  for (const part of (text ?? '').split('_')) {
    const [color, count, mark] = part.split('-');
    const n = int(count, 0, MAX_COUNT);
    if (!Object.hasOwn(PAINTS, color) || n === null || chips.some((c) => c.color === color)) {
      return null;
    }
    chips.push({ color, count: n, mark: int(mark, 1, MAX_MARK) });
  }
  return chips;
}

/** Reads `encode` output. Anything missing or damaged falls back to `base`. */
export function decode(text: string, base: State): State {
  const q = new URLSearchParams(text);
  const currency = q.get('m') ?? '';
  return {
    game: q.get('g') === 'tournament' ? 'tournament' : q.get('g') === 'cash' ? 'cash' : base.game,
    players: int(q.get('p'), MIN_PLAYERS, MAX_PLAYERS) ?? base.players,
    buyIn: int(q.get('b'), 1, MAX_BUY_IN) ?? base.buyIn,
    hours: int(q.get('h'), HOURS[0], HOURS[HOURS.length - 1]) ?? base.hours,
    chips: decodeChips(q.get('c')) ?? base.chips,
    smallBlind: int(q.get('s'), 1, MAX_BUY_IN),
    currency: Object.hasOwn(CURRENCIES, currency) ? currency : base.currency,
  };
}

/** True for a shared table, false for a plain jump such as the skip link's. */
export function carriesTable(hash: string): boolean {
  return new URLSearchParams(hash.slice(1)).has('g');
}

/** A shared link wins over what this browser remembers. */
export function loadState(hash: string, locale: string): State {
  const fresh = freshState(locale);
  let saved = '';
  try {
    saved = localStorage.getItem(KEY) ?? '';
  } catch {
    // storage is blocked: start fresh
  }
  const own = saved ? decode(saved, fresh) : fresh;
  return carriesTable(hash) ? decode(hash.slice(1), own) : own;
}

export function saveState(s: State): void {
  try {
    localStorage.setItem(KEY, encode(s));
  } catch {
    // storage is blocked or full: the page still works
  }
}
