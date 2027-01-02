import type { Level, Pile } from './types';

const SMALL_BLINDS = [
  1, 2, 3, 5, 10, 15, 25, 50, 75, 100, 150, 200, 300, 400, 500, 600, 800, 1000, 1500, 2000, 3000,
  4000, 5000, 6000, 8000, 10000, 15000, 20000, 30000, 40000, 50000, 60000, 80000, 100000,
];
const LEVEL_MINUTES = [5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 45, 60];

/** A table is down to its last hand or two once the big blind is this share of all chips. */
const FINISH_SHARE = 1 / 15;
/** Levels listed beyond the expected finish, in case the night runs long. */
const SPARE_LEVELS = 2;

/** Blind levels for a tournament, and how long each lasts to finish in about `hours`. */
export function tournamentLevels(
  piles: Pick<Pile, 'color' | 'worth'>[],
  chipsInPlay: number,
  hours: number,
): { levels: Level[]; minutes: number } {
  const unit = piles[0].worth;
  const ladder = SMALL_BLINDS.filter((b) => b >= unit && b % unit === 0);
  // odd sets (a smallest chip of 20, say) fall off the usual ladder: double instead
  if (ladder[0] !== unit) {
    ladder.splice(0, ladder.length, ...Array.from({ length: 16 }, (_, i) => unit * 2 ** i));
  }
  let finish = ladder.findIndex((b) => b * 2 >= chipsInPlay * FINISH_SHARE);
  if (finish < 0) finish = ladder.length - 1;
  const smalls = ladder.slice(0, finish + 1 + SPARE_LEVELS);

  const ideal = (hours * 60) / (finish + 1);
  const minutes = LEVEL_MINUTES.reduce((a, b) =>
    Math.abs(b - ideal) < Math.abs(a - ideal) ? b : a,
  );

  const levels: Level[] = smalls.map((small) => ({ small, big: small * 2, retire: [] }));
  for (let i = 0; i + 2 < piles.length; i++) {
    const next = piles[i + 1].worth;
    // the first level from which no blind needs this chip
    let at = levels.length;
    while (at > 0 && levels[at - 1].small % next === 0) at--;
    if (at > 0 && at < levels.length) levels[at].retire.push(piles[i].color);
  }
  return { levels, minutes };
}
