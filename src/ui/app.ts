import { solve, type Answer, type Plan } from '../engine';
import { presetFor } from '../cases';
import { groupMessage } from '../message';
import { amount, CURRENCIES, money } from '../money';
import { PAINTS } from '../palette';
import { carriesTable, encode, saveState, type State } from '../state';
import { chipThickness, dot, pileSvg } from './chips';
import { openClock } from './clockView';
import { h, hours, people } from './dom';
import { countStack, editCase, pickBuyIn, pickGame, pickHours, pickPlayers } from './sheets';
import { currentClock, watchClock } from './ticker';

/** With fewer big blinds than this, people are all in after a few hands. */
const SHORT_STACK = 30;

const DEAL_AGAIN = 'Chip values changed. Collect and deal again.';

const name = (color: string) => PAINTS[color].name;
const list = (words: string[]) =>
  words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;

/** True when a color counts for something else than it did. */
const repriced = (before: Plan, after: Plan) =>
  after.piles.some((p) => before.piles.some((b) => b.color === p.color && b.worth !== p.worth));

export function mountApp(root: HTMLElement, initial: State): void {
  let state = initial;
  let answer: Answer | null = null;
  const shown = new Map<string, number>();

  const change = (patch: Partial<State>): void => {
    // someone joining or leaving should not change what the chips already out are worth
    const before = Object.keys(patch).join() === 'players' ? answer : null;
    const keep = before?.exact && state.game === 'cash' ? { smallBlind: before.plan.small } : {};
    state = { ...state, ...keep, ...patch };
    saveState(state);
    // the link in the address bar is out of date now, and a reload would bring it back
    if (carriesTable(location.hash)) {
      history.replaceState(null, '', location.pathname + location.search);
    }
    update(before?.plan);
  };

  // The sentence. Its buttons stay put so focus returns to them when a sheet closes.
  const word = (open: () => void) =>
    h('button', { type: 'button', class: 'word', 'aria-haspopup': 'dialog', onclick: open });
  const players = word(() => pickPlayers(state, change));
  const game = word(() => pickGame(state, change));
  const buyIn = word(() => pickBuyIn(state, change));
  const night = word(() => pickHours(state, change));
  const chipCase = word(() => editCase(state, change));
  const sentence = h('p', { class: 'sentence' });

  const headline = h('p', { class: 'headline' });
  const piles = h('ol', { class: 'piles' });
  const news = h('p', { class: 'visually-hidden', role: 'status' });
  const note = h('p', { class: 'note' });
  const felt = h(
    'section',
    { class: 'felt', 'aria-label': 'What each player gets' },
    headline,
    piles,
  );
  const blinds = h('div', { class: 'fact' });
  const spare = h('div', { class: 'fact' });
  const send = h(
    'button',
    { type: 'button', class: 'pill ink', onclick: share },
    'Send to the group',
  );
  const count = h(
    'button',
    { type: 'button', class: 'pill', onclick: () => answer && countStack(state, answer.plan) },
    'Count a stack',
  );
  const clock = h('button', {
    type: 'button',
    class: 'pill',
    onclick: () => openClock(answer && answer.plan),
  });
  const table = h('div', { class: 'table' });
  const moreLabel = h('span');
  const more = h('details', { class: 'more' }, h('summary', {}, moreLabel), table);
  const result = h(
    'div',
    { class: 'result' },
    h('div', { class: 'facts' }, blinds, spare, h('div', { class: 'actions' }, send, count, clock)),
    more,
  );
  root.replaceChildren(sentence, felt, note, result, news);

  async function share(): Promise<void> {
    if (!answer) return;
    const url = `${location.origin}${location.pathname}#${encode(state)}`;
    const text = groupMessage(state, answer.plan);
    let done = 'Copied';
    try {
      // the share sheet on phones and tablets; a copy is quicker everywhere else
      if (navigator.share && matchMedia('(pointer: coarse)').matches) {
        await navigator.share({ text, url });
        return;
      }
      await navigator.clipboard.writeText(`${text}\n\n${url}`);
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      done = 'Could not copy';
    }
    send.textContent = done;
    news.textContent = done;
    setTimeout(() => (send.textContent = 'Send to the group'), 1800);
  }

  /** A clock under way can be reached from any table, even one that cannot be dealt. */
  function drawActions(): void {
    const running = currentClock() !== null;
    const cash = state.game === 'cash';
    for (const part of [blinds, spare, send, more]) part.hidden = !answer;
    count.hidden = !answer || !cash;
    clock.textContent = running ? 'Back to the clock' : 'Start the clock';
    if (cash && !running && document.activeElement === clock) count.focus();
    clock.hidden = !running && (cash || !answer);
    result.hidden = !answer && !running;
  }

  function drawSentence(): void {
    const total = state.chips.reduce((n, c) => n + c.count, 0);
    players.textContent = people(state.players);
    game.textContent = state.game === 'cash' ? 'cash game' : 'tournament';
    buyIn.textContent = `${money(state.buyIn, state.currency)} each`;
    night.textContent = `about ${hours(state.hours)}`;
    chipCase.textContent =
      presetFor(state.chips)?.label ?? `${total.toLocaleString('en-US')} chips`;
    sentence.replaceChildren(
      ...(state.game === 'cash'
        ? [players, ', a ', game, ', ', buyIn, ', from a case of ', chipCase, '.']
        : [players, ', a ', game, ' of ', night, ', from a case of ', chipCase, '.']),
    );
  }

  function drawPiles(plan: Plan): void {
    const say = (n: number) => amount(n, state.game, state.currency);
    const thick = chipThickness(Math.max(...plan.piles.map((p) => p.each)));
    const stack = h('strong', {}, say(plan.stack));
    stack.style.setProperty('--length', String(say(plan.stack).length));
    headline.replaceChildren('Each player gets ', stack, ` in ${plan.chipsEach} chips`);
    piles.style.setProperty('--piles', String(plan.piles.length));
    piles.style.setProperty(
      '--length',
      String(Math.max(...plan.piles.map((p) => say(p.worth).length))),
    );
    piles.replaceChildren(
      ...plan.piles.map((p) => {
        const before = shown.get(p.color) ?? 0;
        return h(
          'li',
          { class: 'pile' },
          h('span', { class: 'pile-count' }, h('span', { class: 'times' }, '×'), String(p.each)),
          pileSvg(p.color, p.each, thick, before <= p.each ? before : p.each) as unknown as Node,
          h('span', { class: 'pile-worth' }, say(p.worth)),
          h(
            'span',
            { class: 'pile-name' },
            p.mark === null ? name(p.color) : `${name(p.color)} ${p.mark}`,
          ),
        );
      }),
    );
    shown.clear();
    for (const p of plan.piles) shown.set(p.color, p.each);
  }

  function drawBlinds(a: Answer): void {
    const say = (n: number) => amount(n, state.game, state.currency);
    const pair = (p: Plan) => `${say(p.small)} / ${say(p.big)}`;
    if (state.game === 'tournament') {
      const { minutesPerLevel: minutes } = a.plan;
      blinds.replaceChildren(
        h('h2', {}, 'Blinds'),
        h('p', {}, h('strong', {}, pair(a.plan)), ` to start, up every ${minutes} minutes`),
      );
      return;
    }
    const pace = (i: number) =>
      a.choices.length < 2
        ? ''
        : i === 0
          ? 'slower'
          : i === a.choices.length - 1
            ? 'faster'
            : 'classic';
    blinds.replaceChildren(
      h('h2', { id: 'blinds-title' }, 'Blinds'),
      h(
        'div',
        { class: 'blinds', role: 'group', 'aria-labelledby': 'blinds-title' },
        ...a.choices.map((p, i) =>
          h(
            'button',
            {
              type: 'button',
              'data-blind': p.small,
              'aria-pressed': String(p === a.plan),
              onclick: () => {
                change({ smallBlind: p.small });
                blinds.querySelector<HTMLElement>(`[data-blind="${p.small}"]`)?.focus();
              },
            },
            pair(p),
            pace(i) ? h('small', {}, pace(i)) : null,
          ),
        ),
      ),
    );
  }

  function drawSpare(plan: Plan): void {
    const left =
      plan.piles.reduce((n, p) => n + p.left, 0) + plan.unused.reduce((n, c) => n + c.count, 0);
    spare.replaceChildren(
      h('h2', {}, 'Left in the case'),
      h(
        'p',
        {},
        h('strong', {}, `${left} chips`),
        state.game === 'tournament'
          ? ''
          : plan.rebuys === 0
            ? ', not enough for another buy-in'
            : `, enough for ${plan.rebuys} more ${plan.rebuys === 1 ? 'buy-in' : 'buy-ins'}`,
      ),
    );
  }

  function drawTable(plan: Plan): void {
    const say = (n: number) => amount(n, state.game, state.currency);
    const th = (text: string, scope: string) => h('th', { scope }, text);
    const chips = h(
      'table',
      {},
      h('caption', {}, 'Hand out'),
      h(
        'thead',
        {},
        h(
          'tr',
          {},
          ...['Chip', 'Worth', 'Each', 'Adds up to', 'Stays in case'].map((t) => th(t, 'col')),
        ),
      ),
      h(
        'tbody',
        {},
        ...plan.piles.map((p) =>
          h(
            'tr',
            {},
            h('th', { scope: 'row' }, dot(p.color), name(p.color)),
            h('td', {}, say(p.worth)),
            h('td', {}, String(p.each)),
            h('td', {}, say(p.each * p.worth)),
            h('td', {}, String(p.left)),
          ),
        ),
      ),
    );
    const parts: Node[] = [chips];
    if (plan.levels.length) {
      const clockTime = (i: number) => {
        const m = i * plan.minutesPerLevel;
        return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
      };
      parts.push(
        h(
          'table',
          { class: 'levels' },
          h('caption', {}, 'Blinds through the night'),
          h(
            'thead',
            {},
            h('tr', {}, ...['Level', 'From', 'Blinds', 'Trade in'].map((t) => th(t, 'col'))),
          ),
          h(
            'tbody',
            {},
            ...plan.levels.map((l, i) =>
              h(
                'tr',
                {},
                h('th', { scope: 'row' }, String(i + 1)),
                h('td', {}, clockTime(i)),
                h('td', {}, `${say(l.small)} / ${say(l.big)}`),
                h(
                  'td',
                  {},
                  ...(l.retire.length ? [dot(l.retire[0]), list(l.retire.map(name))] : ['–']),
                ),
              ),
            ),
          ),
        ),
      );
    }
    moreLabel.textContent = plan.levels.length
      ? 'Every chip and blind level'
      : 'Every chip, counted';
    table.replaceChildren(...parts);
  }

  function explain(a: Answer, before?: Plan): string {
    const { plan } = a;
    const out: string[] = [];
    if (before && repriced(before, plan)) out.push(DEAL_AGAIN);
    if (!a.exact) {
      const want = money(state.buyIn, state.currency);
      const got = money(plan.stack, state.currency);
      out.push(
        `This case can’t split into ${want} for ${people(state.players)}. ${got} is the closest.`,
        a.maxPlayers
          ? `It does work for up to ${people(a.maxPlayers)}.`
          : 'Add chips or change the buy-in.',
      );
    }
    if (a.exact && state.game === 'cash' && plan.stack < plan.big * SHORT_STACK) {
      out.push(
        'These stacks are short, so it will be a quick game.',
        plan.small > a.choices[0].small
          ? 'Pick smaller blinds for a longer one.'
          : 'Raise the buy-in or use more chips for a longer one.',
      );
    }
    const odd = plan.piles.find(
      (p) =>
        p.mark !== null && state.game === 'cash' && p.worth !== p.mark && p.worth !== p.mark * 100,
    );
    if (odd) {
      out.push(
        `Tonight the number isn’t the price: a chip that says ${odd.mark} counts as ${money(odd.worth, state.currency)}.`,
      );
    }
    if (plan.unused.length) {
      out.push(
        `${list(plan.unused.map((c) => name(c.color)))} can stay in the case. Fewer colors are easier to remember.`,
      );
    }
    return out.join(' ');
  }

  function update(before?: Plan): void {
    drawSentence();
    answer = solve({ ...state, minUnit: CURRENCIES[state.currency].coin });
    felt.classList.toggle('empty', !answer);
    drawActions();
    if (!answer) {
      headline.textContent = 'Not enough chips to deal';
      piles.replaceChildren();
      shown.clear();
      note.textContent = `Everyone needs at least a few of each color. Add chips to the case, or split ${people(state.players)} over two tables.`;
      note.hidden = false;
      news.textContent = 'Not enough chips to deal';
      return;
    }
    const { plan } = answer;
    drawPiles(plan);
    drawBlinds(answer);
    drawSpare(plan);
    drawTable(plan);
    note.textContent = explain(answer, before);
    note.hidden = note.textContent === '';
    const say = (n: number) => amount(n, state.game, state.currency);
    const first = before && repriced(before, plan) ? `${DEAL_AGAIN} ` : '';
    news.textContent = `${first}Each player gets ${say(plan.stack)}: ${list(plan.piles.map((p) => `${p.each} ${name(p.color).toLowerCase()}`))}. Blinds ${say(plan.small)} and ${say(plan.big)}.`;
  }

  update();
  watchClock(drawActions);
}
