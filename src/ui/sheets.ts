import { MAX_PLAYERS, MIN_PLAYERS, type Chip, type Plan } from '../engine';
import { presetFor, PRESETS } from '../cases';
import { CURRENCIES, MAX_BUY_IN, money, parseMoney } from '../money';
import { PAINTS } from '../palette';
import { HOURS, MAX_COUNT, MAX_MARK, type State } from '../state';
import { dot } from './chips';
import { h, hours } from './dom';
import { choices, openSheet } from './sheet';

type Change = (patch: Partial<State>) => void;

export function pickPlayers(s: State, change: Change): void {
  const range = Array.from({ length: MAX_PLAYERS - MIN_PLAYERS + 1 }, (_, i) => i + MIN_PLAYERS);
  openSheet('How many players?', (close) => [
    choices(
      range.map((n) => ({ value: n, label: String(n) })),
      s.players,
      (players) => {
        change({ players });
        close();
      },
      'grid',
    ),
  ]);
}

export function pickGame(s: State, change: Change): void {
  openSheet('What are you playing?', (close) => [
    choices(
      [
        {
          value: 'cash' as const,
          label: 'Cash game',
          note: 'Chips are money. Come and go, buy more, cash out whenever you like.',
        },
        {
          value: 'tournament' as const,
          label: 'Tournament',
          note: 'Chips are points. Everyone starts equal, blinds rise, last one with chips wins.',
        },
      ],
      s.game,
      (game) => {
        change({ game, smallBlind: null });
        close();
      },
      'stacked',
    ),
  ]);
}

export function pickHours(s: State, change: Change): void {
  openSheet('How long should it last?', (close) => [
    choices(
      HOURS.map((n) => ({ value: n, label: hours(n) })),
      s.hours,
      (n) => {
        change({ hours: n });
        close();
      },
      'grid wide',
    ),
  ]);
}

export function pickBuyIn(s: State, change: Change): void {
  openSheet('How much does each player put in?', (close) => {
    const tiles = h('div');
    const input = h('input', {
      id: 'buy-in',
      type: 'text',
      inputmode: 'decimal',
      autocomplete: 'off',
      'aria-describedby': 'buy-in-error',
    });
    const error = h('p', { id: 'buy-in-error', class: 'error', role: 'alert' });
    const sign = h('span', { class: 'sign', 'aria-hidden': 'true' });
    let code = s.currency;
    const draw = (): void => {
      const { symbol, buyIns } = CURRENCIES[code];
      sign.textContent = symbol;
      const set = (buyIn: number) => {
        change({ buyIn, smallBlind: null });
        close();
      };
      tiles.replaceChildren(
        choices(
          buyIns.map((n) => ({ value: n, label: money(n, code) })),
          code === s.currency ? s.buyIn : buyIns[2],
          set,
          'grid wide',
        ),
      );
    };
    draw();
    const currency = h(
      'select',
      {
        id: 'currency',
        onchange: () => {
          code = currency.value;
          change({ currency: code, buyIn: CURRENCIES[code].buyIns[2], smallBlind: null });
          draw();
        },
      },
      ...Object.entries(CURRENCIES).map(([id, c]) =>
        h('option', { value: id, selected: id === s.currency }, `${c.symbol} ${id}`),
      ),
    );
    return [
      tiles,
      h(
        'form',
        {
          class: 'own-amount',
          onsubmit: (e) => {
            e.preventDefault();
            const buyIn = parseMoney(input.value);
            if (buyIn === null || buyIn > MAX_BUY_IN) {
              error.textContent =
                buyIn === null
                  ? 'Type an amount, like 25.'
                  : `That is too much. The most is ${money(MAX_BUY_IN, code)}.`;
              input.focus();
              return;
            }
            change({ buyIn, smallBlind: null });
            close();
          },
        },
        h('label', { for: 'buy-in' }, 'Another amount'),
        h('div', { class: 'field' }, sign, input, h('button', { class: 'pill ink' }, 'Use it')),
        error,
      ),
      h('p', { class: 'aside' }, h('label', { for: 'currency' }, 'Currency'), currency),
    ];
  });
}

export function editCase(s: State, change: Change): void {
  openSheet(
    'What’s in your case?',
    () => {
      let chips = s.chips.map((c) => ({ ...c }));
      let numbered = chips.some((c) => c.mark !== null);
      const sizes = h('div');
      const rows = h('ol', { class: 'case' });
      const add = h('div', { class: 'add' });
      const hint = h('p', { class: 'aside' });
      const USUAL = [1, 5, 25, 100, 500, 1000, 5000, 10000, 25000, 100000];

      const save = (): void => change({ chips: chips.map((c) => ({ ...c })), smallBlind: null });
      /** Redrawing replaces the button just used, so focus goes to the first of these left. */
      const redraw = (...focus: [within: HTMLElement, selector: string][]): void => {
        save();
        draw();
        for (const [within, selector] of focus) {
          const target = within.querySelector<HTMLElement>(`${selector}:not(:disabled)`);
          if (target) return target.focus();
        }
      };
      const numberField = (
        chip: Chip,
        key: 'count' | 'mark',
        label: string,
        max: number,
      ): HTMLElement => {
        const input = h('input', {
          type: 'text',
          inputmode: 'numeric',
          autocomplete: 'off',
          'aria-label': `${PAINTS[chip.color].name}: ${label}`,
          value: chip[key] ?? '',
          oninput: () => {
            const n = Number(input.value);
            const ok = /^\d+$/.test(input.value) && n >= (key === 'mark' ? 1 : 0) && n <= max;
            input.setAttribute('aria-invalid', String(!ok));
            if (!ok) return;
            chip[key] = n;
            save();
            drawSizes();
          },
          onfocus: () => input.select(),
        });
        return input;
      };
      const drawSizes = (): void => {
        sizes.replaceChildren(
          choices(
            [...PRESETS]
              .sort((a, b) => Number(a.id) - Number(b.id))
              .map((p) => ({ value: p.id, label: p.label.replace(' chips', '') })),
            presetFor(chips)?.id ?? '',
            (id) => {
              chips = PRESETS.find((p) => p.id === id)!.chips.map((c, i) => ({
                ...c,
                mark: numbered ? USUAL[i] : null,
              }));
              redraw([sizes, '[aria-pressed="true"]']);
            },
            'grid',
          ),
        );
      };
      const draw = (): void => {
        drawSizes();
        rows.replaceChildren(
          ...chips.map((chip, i) => {
            const { name } = PAINTS[chip.color];
            return h(
              'li',
              {},
              dot(chip.color),
              h('span', { class: 'case-name' }, name),
              h('span', { class: 'case-field' }, numberField(chip, 'count', 'how many', MAX_COUNT)),
              numbered
                ? h(
                    'span',
                    { class: 'case-field' },
                    numberField(chip, 'mark', 'number on the chip', MAX_MARK),
                  )
                : h(
                    'button',
                    {
                      type: 'button',
                      class: 'icon',
                      // not disabled, so the button keeps focus when its color reaches the top
                      'aria-disabled': String(i === 0),
                      'aria-label': `Make ${name} worth less`,
                      onclick: () => {
                        if (i === 0) return;
                        [chips[i - 1], chips[i]] = [chips[i], chips[i - 1]];
                        redraw([rows, `[aria-label="Make ${name} worth less"]`]);
                      },
                    },
                    '↑',
                  ),
              h(
                'button',
                {
                  type: 'button',
                  class: 'icon remove',
                  disabled: chips.length === 1,
                  'aria-label': `Remove ${name}`,
                  onclick: () => {
                    chips = chips.filter((c) => c !== chip);
                    redraw(
                      [rows, `li:nth-child(${i + 1}) .remove`],
                      [rows, 'li:last-child .remove'],
                      [add, `[aria-label="Add ${name}"]`],
                    );
                  },
                },
                '×',
              ),
            );
          }),
        );
        rows.classList.toggle('numbered', numbered);
        hint.textContent = numbered
          ? 'Left: how many you have. Right: the number on the chip.'
          : 'The top color is worth the least. Use ↑ to change the order.';
        const missing = Object.keys(PAINTS).filter((c) => !chips.some((x) => x.color === c));
        add.replaceChildren(
          ...(missing.length ? [h('span', {}, 'Add')] : []),
          ...missing.map((color, i) =>
            h(
              'button',
              {
                type: 'button',
                class: 'swatch',
                'aria-label': `Add ${PAINTS[color].name}`,
                onclick: () => {
                  chips.push({ color, count: 50, mark: numbered ? USUAL[chips.length] : null });
                  redraw(
                    [add, `.swatch:nth-of-type(${i + 1})`],
                    [add, '.swatch:last-child'],
                    [rows, 'li:last-child .remove'],
                  );
                },
              },
              dot(color),
            ),
          ),
        );
      };
      draw();
      const toggle = h('input', {
        type: 'checkbox',
        id: 'numbered',
        checked: numbered,
        onchange: () => {
          numbered = toggle.checked;
          chips = chips.map((c, i) => ({ ...c, mark: numbered ? USUAL[i] : null }));
          redraw();
        },
      });
      return [
        sizes,
        h(
          'label',
          { class: 'switch', for: 'numbered' },
          h('span', {}, 'My chips have numbers on them'),
          toggle,
        ),
        rows,
        hint,
        add,
      ];
    },
    { className: 'tall' },
  );
}

/** Cashing out: what is this pile worth? */
export function countStack(s: State, plan: Plan): void {
  openSheet('What’s this stack worth?', () => {
    const counts = plan.piles.map(() => 0);
    const total = h('output', { class: 'total' }, money(0, s.currency));
    const inputs = plan.piles.map((p, i) => {
      const input = h('input', {
        type: 'text',
        inputmode: 'numeric',
        autocomplete: 'off',
        placeholder: '0',
        id: `count-${p.color}`,
        oninput: () => {
          const ok = /^\d{0,4}$/.test(input.value);
          input.setAttribute('aria-invalid', String(!ok));
          counts[i] = ok ? Number(input.value) : 0;
          const sum = plan.piles.reduce((n, pile, j) => n + pile.worth * counts[j], 0);
          total.textContent = money(sum, s.currency);
        },
      });
      return h(
        'li',
        {},
        dot(p.color),
        h(
          'label',
          { class: 'case-name', for: `count-${p.color}` },
          `${PAINTS[p.color].name}, ${money(p.worth, s.currency)}`,
        ),
        h('span', { class: 'case-field' }, input),
      );
    });
    return [
      h('ol', { class: 'case' }, ...inputs),
      h('p', { class: 'total-row' }, 'Pay out', total),
    ];
  });
}
