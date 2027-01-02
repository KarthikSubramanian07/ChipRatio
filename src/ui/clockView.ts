import { advance, goTo, remaining, startClock, togglePause, type Clock } from '../clock';
import type { Plan } from '../engine';
import { amount } from '../money';
import { PAINTS } from '../palette';
import { h } from './dom';
import { openSheet } from './sheet';
import { allowSound, currentClock, onTick, setClock } from './ticker';

/** Opens the clock that is running, or starts one for `plan`. */
export function openClock(plan: Plan | null): void {
  if (!currentClock()) {
    if (!plan) return;
    setClock(startClock(plan.levels, plan.minutesPerLevel, Date.now()));
  }
  allowSound();

  const say = (n: number) => amount(n, 'tournament', 'USD');
  const colors = (list: string[]) => list.map((c) => PAINTS[c].name.toLowerCase()).join(' and ');
  let lock: WakeLockSentinel | null = null;
  let closed = false;
  let close = (): void => {};
  const stayAwake = async (): Promise<void> => {
    if (document.visibilityState !== 'visible' || !('wakeLock' in navigator)) return;
    try {
      const got = await navigator.wakeLock.request('screen');
      if (closed) void got.release();
      else lock = got;
    } catch {
      // refused on low battery: the screen may dim, the clock stays right
    }
  };

  const label = h('p', { class: 'clock-level' });
  const time = h('p', { class: 'clock-time', role: 'timer' });
  const blinds = h('p', { class: 'clock-blinds' });
  const trade = h('p', { class: 'clock-trade' });
  const next = h('p', { class: 'clock-next' });
  const news = h('p', { class: 'visually-hidden', role: 'status' });
  const pause = h('button', { type: 'button', class: 'pill ink', onclick: () => set(togglePause) });
  const jump = (by: number) => () => set((c, now) => goTo(c, c.level + by, now));
  const back = h('button', { type: 'button', class: 'pill', onclick: jump(-1) }, 'Back');
  const skip = h('button', { type: 'button', class: 'pill', onclick: jump(1) }, 'Next level');
  const set = (f: (c: Clock, now: number) => Clock): void => {
    const now = Date.now();
    setClock(f(advance(currentClock()!, now), now));
  };

  let wasOver: boolean | null = null;
  const draw = (moved: boolean): void => {
    const clock = currentClock();
    if (!clock) return close();
    const level = clock.levels[clock.level];
    const up = clock.levels[clock.level + 1];
    const seconds = Math.ceil(remaining(clock, Date.now()) / 1000);
    const over = !up && seconds === 0;
    const tradeIn = level.retire.length ? `Trade in ${colors(level.retire)} now` : '';
    const swap = up?.retire.length ? `, then trade in ${colors(up.retire)}` : '';
    label.textContent = `Level ${clock.level + 1}`;
    time.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    blinds.textContent = `${say(level.small)} / ${say(level.big)}`;
    blinds.style.setProperty('--length', String(blinds.textContent.length));
    trade.textContent = tradeIn;
    trade.hidden = !tradeIn;
    next.textContent = up
      ? `Next ${say(up.small)} / ${say(up.big)}${swap}`
      : over
        ? 'Stay at these blinds until someone wins'
        : 'Last level';
    pause.textContent = clock.left === null ? 'Pause' : 'Resume';
    if (moved) {
      news.textContent = `Blinds are now ${say(level.small)} and ${say(level.big)}.${tradeIn && ` ${tradeIn}.`}`;
    } else if (over && wasOver === false) {
      news.textContent = `${next.textContent}.`;
    }
    wasOver = over;
    for (const [button, off] of [
      [back, clock.level === 0],
      [skip, !up],
    ] as const) {
      if (off && button === document.activeElement) pause.focus();
      button.disabled = off;
    }
  };

  void stayAwake();
  document.addEventListener('visibilitychange', stayAwake);
  openSheet(
    'Blind clock',
    (done) => {
      close = done;
      return [
        h('div', { class: 'clock' }, label, blinds, trade, time, next, news),
        h('div', { class: 'clock-controls' }, back, pause, skip),
        h(
          'p',
          { class: 'aside' },
          'You can close this. The clock keeps running, and chimes while this page is on screen.',
          h(
            'button',
            {
              type: 'button',
              class: 'link',
              onclick: () => {
                done(); // first, so focus is back on the page before its clock button changes
                setClock(null);
              },
            },
            'End the clock',
          ),
        ),
      ];
    },
    {
      className: 'clock-sheet',
      onClose: () => {
        closed = true;
        onTick(null);
        document.removeEventListener('visibilitychange', stayAwake);
        void lock?.release();
      },
    },
  );
  onTick(draw);
  draw(false);
}
