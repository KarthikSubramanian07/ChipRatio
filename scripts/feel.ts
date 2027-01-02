// Prints the answer for a spread of real tables, to judge by eye after an engine change.
import { solve, type Chip, type Setup } from '../src/engine';
import { PRESETS } from '../src/cases';

const cents = (n: number) => (n < 100 ? `${n}¢` : `$${n / 100}`);

function show(title: string, setup: Setup): void {
  const t = performance.now();
  const a = solve(setup);
  const ms = Math.round(performance.now() - t);
  if (!a) return console.log(`${title}: not enough chips`);
  const f = setup.game === 'cash' ? cents : String;
  const line = (p: typeof a.plan) =>
    `${f(p.small)}/${f(p.big)}  ${p.piles.map((x) => `${x.each}×${f(x.worth)} ${x.color}`).join(', ')}  = ${f(p.stack)} in ${p.chipsEach}`;
  console.log(`\n${title}${a.exact ? '' : `  [closest; exact up to ${a.maxPlayers}]`} (${ms} ms)`);
  for (const p of a.choices) {
    console.log(
      `  ${p === a.plan ? '*' : ' '} ${line(p)}${setup.game === 'cash' ? `, ${p.rebuys} rebuys` : ''}`,
    );
  }
  if (a.plan.levels.length) {
    console.log(
      `    ${a.plan.minutesPerLevel} min: ${a.plan.levels.map((l) => `${l.small}/${l.big}${l.retire.length ? ` (-${l.retire})` : ''}`).join(' ')}`,
    );
  }
}

const numbered = (chips: Chip[], marks: number[]) =>
  chips.map((c, i) => ({ ...c, mark: marks[i] }));
for (const preset of PRESETS) {
  for (const players of [4, 6, 9]) {
    for (const buyIn of [500, 1000, 2000, 5000, 10000]) {
      show(`${preset.label}, ${players} players, ${cents(buyIn)}`, {
        game: 'cash',
        players,
        buyIn,
        hours: 3,
        chips: preset.chips,
        smallBlind: null,
      });
    }
    show(`${preset.label}, ${players} players, 3 h tournament`, {
      game: 'tournament',
      players,
      buyIn: 0,
      hours: 3,
      chips: preset.chips,
      smallBlind: null,
    });
  }
}
const five = PRESETS[1].chips;
for (const marks of [
  [1, 5, 25, 50, 100],
  [1, 5, 10, 25, 100],
  [5, 10, 25, 50, 100],
  [25, 100, 500, 1000, 5000],
]) {
  for (const game of ['cash', 'tournament'] as const) {
    show(`500 numbered ${marks}, 6 players, ${game}`, {
      game,
      players: 6,
      buyIn: 2000,
      hours: 3,
      chips: numbered(five, marks),
      smallBlind: null,
    });
  }
}
