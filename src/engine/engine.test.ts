import { describe, expect, it } from 'vitest';
import { PRESETS } from '../cases';
import { MAX_PLAYERS, MIN_PLAYERS, solve, type Chip, type Plan, type Setup } from './index';
import { isCommonAmount } from './worths';

const case500 = PRESETS.find((p) => p.id === '500')!.chips;
const table = (patch: Partial<Setup> = {}): Setup => ({
  game: 'cash',
  players: 6,
  buyIn: 2000,
  hours: 3,
  chips: case500,
  smallBlind: null,
  ...patch,
});
const numbered = (marks: number[], count = 100): Chip[] =>
  marks.map((mark, i) => ({ color: ['white', 'red', 'blue', 'green', 'black'][i], count, mark }));
const deal = (p: Plan) => p.piles.map((x) => `${x.each} ${x.color} @${x.worth}`).join(', ');

/** Everything that must hold for a stack to be dealt from a real case. */
function check(setup: Setup, plan: Plan): void {
  let stack = 0;
  for (const [i, pile] of plan.piles.entries()) {
    const chip = setup.chips.find((c) => c.color === pile.color)!;
    expect(pile.each).toBeGreaterThan(0);
    expect(pile.left).toBe(chip.count - pile.each * setup.players);
    expect(pile.left).toBeGreaterThanOrEqual(0);
    if (i > 0) expect(pile.worth).toBeGreaterThan(plan.piles[i - 1].worth);
    stack += pile.each * pile.worth;
  }
  expect(plan.stack).toBe(stack);
  expect(plan.big).toBe(plan.small * 2);
  const used = plan.piles.map((p) => p.color);
  expect([...used, ...plan.unused.map((c) => c.color)].sort()).toEqual(
    setup.chips.map((c) => c.color).sort(),
  );
}

describe('cash games', () => {
  it('deals every usual table exactly, in amounts people use', () => {
    for (const { chips } of PRESETS) {
      for (let players = MIN_PLAYERS; players <= MAX_PLAYERS; players++) {
        for (const buyIn of [500, 1000, 2000, 4000, 5000, 10000]) {
          const setup = table({ chips, players, buyIn });
          const a = solve(setup)!;
          for (const plan of a.choices) {
            check(setup, plan);
            expect(plan.piles.every((p) => isCommonAmount(p.worth))).toBe(true);
          }
          expect(a.choices).toContain(a.plan);
          if (a.exact) expect(a.choices.every((p) => p.stack === buyIn)).toBe(true);
          else expect(a.plan.stack).not.toBe(buyIn);
        }
      }
    }
  });

  it('never fails a table of up to nine with a case of 300 or more', () => {
    for (const { chips } of PRESETS.filter((p) => p.id !== '200')) {
      for (let players = 2; players <= 9; players++) {
        for (const buyIn of [500, 1000, 2000, 4000, 5000, 10000]) {
          expect(solve(table({ chips, players, buyIn }))!.exact).toBe(true);
        }
      }
    }
  });

  it('gives the answer printed on the home page', () => {
    const { plan, choices } = solve(table())!;
    expect(deal(plan)).toBe('20 white @10, 10 red @50, 3 blue @100, 2 green @500');
    expect(choices.map((p) => p.small)).toEqual([5, 10, 25]);
  });

  it('can always make change: each chip is a whole number of the one below', () => {
    for (const buyIn of [700, 1500, 2000, 3500, 6000]) {
      for (const { piles } of solve(table({ buyIn }))!.choices) {
        piles.slice(1).forEach((p, i) => expect(p.worth % piles[i].worth).toBe(0));
      }
    }
  });

  it('plays the blinds the host picked, and ignores a pick that no longer fits', () => {
    expect(solve(table({ smallBlind: 25 }))!.plan.small).toBe(25);
    expect(solve(table({ smallBlind: 3 }))!.plan.small).toBe(10);
  });

  it('goes on offering blinds already in play when players leave', () => {
    const { chips } = PRESETS.find((p) => p.id === '200')!;
    const { small } = solve(table({ chips, players: 11, buyIn: 500 }))!.plan;
    const a = solve(table({ chips, players: 5, buyIn: 500, smallBlind: small }))!;
    expect(a.plan.small).toBe(small);
    expect(a.choices).toHaveLength(3);
    expect(solve(table({ chips, players: 5, buyIn: 500 }))!.plan.small).not.toBe(small);
  });

  it('counts only buy-ins the case can really hand out', () => {
    const { plan } = solve(table())!;
    const bank = plan.piles.reduce((n, p) => n + p.left * p.worth, 0);
    expect(plan.rebuys).toBeGreaterThan(0);
    expect(plan.rebuys * plan.stack).toBeLessThanOrEqual(bank);
  });

  it('owns up when the case is too small, and says which table would work', () => {
    const setup = table({
      chips: PRESETS.find((p) => p.id === '200')!.chips,
      players: 12,
      buyIn: 2137,
    });
    const a = solve(setup)!;
    expect(a.exact).toBe(false);
    check(setup, a.plan);
    const few = table({
      chips: numbered([1, 5, 25], 30).map((c) => ({ ...c, mark: null })),
      players: 10,
    });
    const b = solve(few)!;
    if (!b.exact && b.maxPlayers)
      expect(solve({ ...few, players: b.maxPlayers })!.exact).toBe(true);
  });

  it('has no answer when nobody can get a chip', () => {
    expect(solve(table({ chips: [{ color: 'white', count: 5, mark: null }] }))).toBeNull();
    expect(solve(table({ chips: [] }))).toBeNull();
  });

  it('uses no coins where nobody pays with them', () => {
    const { choices } = solve(table({ buyIn: 50000, minUnit: 100 }))!;
    expect(choices.flatMap((p) => p.piles).every((p) => p.worth % 100 === 0)).toBe(true);
  });
});

describe('numbered chips', () => {
  it('keeps the printed ratios', () => {
    for (const marks of [
      [1, 5, 25, 100],
      [5, 10, 25, 50, 100],
      [25, 100, 500, 1000],
    ]) {
      const { plan } = solve(table({ chips: numbered(marks) }))!;
      const factor = plan.piles[0].worth / plan.piles[0].mark!;
      expect(plan.piles.every((p) => p.worth === p.mark! * factor)).toBe(true);
    }
  });

  it('sorts by the number, whatever order the case is in', () => {
    const chips = numbered([100, 5, 25, 1]);
    const { plan } = solve(table({ chips, game: 'tournament' }))!;
    expect(plan.piles.map((p) => p.mark)).toEqual(
      plan.piles.map((p) => p.mark).sort((a, b) => a! - b!),
    );
  });

  it('treats two colors with one number as one chip', () => {
    const chips = numbered([5, 5, 25, 100]);
    chips[1].count = 200;
    const setup = table({ chips, game: 'tournament' });
    const { plan } = solve(setup)!;
    check(setup, plan);
    expect(plan.piles.filter((p) => p.mark === 5).map((p) => p.color)).toEqual(['red']);
  });
});

describe('tournaments', () => {
  const tables = PRESETS.flatMap(({ chips }) =>
    [2, 4, 6, 9, 12].flatMap((players) =>
      [1, 2, 3, 4, 5].map((hours) => table({ game: 'tournament', chips, players, hours })),
    ),
  );

  it('starts everyone on a round stack the case can build', () => {
    for (const setup of tables) {
      const { plan, exact } = solve(setup)!;
      check(setup, plan);
      expect(exact).toBe(true);
      expect(plan.stack % 50).toBe(0);
    }
  });

  it('only asks for blinds that the chips still on the table can pay', () => {
    for (const setup of tables) {
      const { piles, levels } = solve(setup)!.plan;
      let live = piles;
      let previous = 0;
      for (const level of levels) {
        live = live.filter((p) => !level.retire.includes(p.color));
        expect(level.small % live[0].worth).toBe(0);
        expect(level.small).toBeGreaterThan(previous);
        previous = level.small;
      }
      expect(live.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('runs out of road near the time the host asked for', () => {
    for (const setup of tables) {
      const { levels, minutesPerLevel, stack } = solve(setup)!.plan;
      const end = levels.findIndex((l) => l.big >= (stack * setup.players) / 15) + 1;
      expect(end).toBeGreaterThan(0);
      expect((end * minutesPerLevel) / 60 / setup.hours).toBeGreaterThan(0.75);
      expect((end * minutesPerLevel) / 60 / setup.hours).toBeLessThan(1.3);
    }
  });

  it('handles a set that is off the usual blind ladder', () => {
    const chips = numbered([20, 100, 500]);
    const { levels } = solve(table({ game: 'tournament', chips }))!.plan;
    expect(levels[0].small).toBe(20);
    expect(levels.every((l) => l.small % 20 === 0)).toBe(true);
  });
});
