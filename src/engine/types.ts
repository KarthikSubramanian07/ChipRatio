// Amounts are integers everywhere. In a cash game they are the currency's smallest unit
// (cents); in a tournament they are points.

export type Game = 'cash' | 'tournament';

/** One color in the host's case. */
export interface Chip {
  color: string;
  /** How many the case holds. */
  count: number;
  /** The number printed on the chip, or null for a plain chip. */
  mark: number | null;
}

export interface Setup {
  game: Game;
  players: number;
  /** Cash game: what each player pays. */
  buyIn: number;
  /** Tournament: how long the night should last. */
  hours: number;
  /** Case order is also value order for plain chips: first color, smallest value. */
  chips: Chip[];
  /** Small blind the host picked, or null for the recommended one. */
  smallBlind: number | null;
  /** The smallest amount of money anyone pays with: 1 for dollars, 25 for reais, 100 for yen. */
  minUnit?: number;
}

/** One pile in front of a player. */
export interface Pile {
  color: string;
  mark: number | null;
  /** What one chip stands for. */
  worth: number;
  /** How many each player gets. */
  each: number;
  /** How many stay in the case once everyone has a stack. */
  left: number;
}

export interface Level {
  small: number;
  big: number;
  /** Colors nobody needs from this level on: swap them for bigger chips. */
  retire: string[];
}

export interface Plan {
  /** Smallest value first. */
  piles: Pile[];
  /** Colors that stay in the case. */
  unused: Chip[];
  stack: number;
  chipsEach: number;
  small: number;
  big: number;
  /** Cash: how many more people can buy in with what is left in the case. */
  rebuys: number;
  /** Tournament only. */
  levels: Level[];
  minutesPerLevel: number;
}

export interface Answer {
  plan: Plan;
  /** Every blind size worth offering, smallest first; `plan` is one of them. */
  choices: Plan[];
  /** False when the case cannot make the buy-in exactly, and `plan.stack` is the closest. */
  exact: boolean;
  /** When not exact: the largest table this case can serve exactly, or null. */
  maxPlayers: number | null;
}
