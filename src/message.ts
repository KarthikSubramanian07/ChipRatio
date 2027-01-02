import type { Plan } from './engine';
import { amount, money } from './money';
import { PAINTS } from './palette';
import type { State } from './state';

/** What the host pastes into the group chat. */
export function groupMessage(s: State, plan: Plan): string {
  const say = (n: number) => amount(n, s.game, s.currency);
  const title =
    s.game === 'cash'
      ? `Poker tonight: ${money(plan.stack, s.currency)} buy-in, blinds ${say(plan.small)}/${say(plan.big)}`
      : `Poker tournament: everyone starts with ${say(plan.stack)}, about ${s.hours} ${s.hours === 1 ? 'hour' : 'hours'}`;
  const lines = plan.piles.map(
    (p) => `${p.each} × ${PAINTS[p.color].name.toLowerCase()} (${say(p.worth)})`,
  );
  const extra =
    s.game === 'tournament'
      ? [
          `Blinds start at ${say(plan.small)}/${say(plan.big)} and go up every ${plan.minutesPerLevel} minutes.`,
        ]
      : [];
  return [
    title,
    '',
    `Each of the ${s.players} players gets ${plan.chipsEach} chips:`,
    ...lines,
    ...extra,
  ].join('\n');
}
