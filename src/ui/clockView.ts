import type { Plan } from '../engine';
import { advance, goTo, readClock, remaining, startClock, togglePause, type Clock } from '../clock';
import { amount } from '../money';
import { PAINTS } from '../palette';
import { h } from './dom';
import { openSheet } from './sheet';

const KEY = 'chipratio.clock';

function store(clock: Clock | null, plan: string): void {
  try {
    if (clock) localStorage.setItem(KEY, JSON.stringify({ ...clock, plan }));
    else localStorage.removeItem(KEY);
  } catch {
    // storage is blocked: the clock runs, it just will not survive a reload
  }
}

/** The clock saved for this exact structure, if a game is under way. */
export function savedClock(plan: Plan, id: string): Clock | null {
  try {
    const text = localStorage.getItem(KEY);
    return text && JSON.parse(text).plan === id ? readClock(text, plan.levels.length) : null;
  } catch {
    return null;
  }
}

function chime(audio: AudioContext | null): void {
  if (!audio) return;
  for (const [i, pitch] of [660, 880].entries()) {
    const at = audio.currentTime + i * 0.18;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.frequency.value = pitch;
    volume.gain.setValueAtTime(0.25, at);
    volume.gain.exponentialRampToValueAtTime(0.001, at + 0.7);
    tone.connect(volume).connect(audio.destination);
    tone.start(at);
    tone.stop(at + 0.7);
  }
}

export function openClock(plan: Plan, id: string, onChange: () => void): void {
  const { levels, minutesPerLevel: minutes } = plan;
  const say = (n: number) => amount(n, 'tournament', 'USD');
  let clock = savedClock(plan, id) ?? startClock(minutes, Date.now());
  store(clock, id);

  const audio = typeof AudioContext === 'undefined' ? null : new AudioContext();
  let lock: WakeLockSentinel | null = null;
  let closed = false;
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
  const next = h('p', { class: 'clock-next' });
  const news = h('p', { class: 'visually-hidden', role: 'status' });
  const pause = h('button', { type: 'button', class: 'pill ink', onclick: () => set(togglePause) });
  const back = h('button', { type: 'button', class: 'pill', onclick: () => jump(-1) }, 'Back');
  const skip = h('button', { type: 'button', class: 'pill', onclick: () => jump(1) }, 'Next level');

  const draw = (): void => {
    const now = Date.now();
    const moved = advance(clock, minutes, levels.length, now);
    if (moved !== clock) {
      clock = moved;
      store(clock, id);
      chime(audio);
      navigator.vibrate?.(300);
      announce();
    }
    const level = levels[clock.level];
    const up = levels[clock.level + 1];
    const seconds = Math.ceil(remaining(clock, now) / 1000);
    label.textContent = `Level ${clock.level + 1}`;
    time.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    blinds.textContent = `${say(level.small)} / ${say(level.big)}`;
    const swap = up?.retire.length
      ? `, then trade in ${up.retire.map((c) => PAINTS[c].name.toLowerCase()).join(' and ')}`
      : '';
    next.textContent = up ? `Next ${say(up.small)} / ${say(up.big)}${swap}` : 'Last level';
    pause.textContent = clock.left === null ? 'Pause' : 'Resume';
    back.disabled = clock.level === 0;
    skip.disabled = !up;
  };
  const announce = (): void => {
    const { small, big } = levels[clock.level];
    news.textContent = `Blinds are now ${say(small)} and ${say(big)}`;
  };
  const set = (f: (c: Clock, now: number) => Clock): void => {
    clock = f(clock, Date.now());
    store(clock, id);
    draw();
  };
  const jump = (by: number): void => {
    set((c, now) => goTo(c, c.level + by, minutes, now));
    announce();
  };

  void stayAwake();
  document.addEventListener('visibilitychange', stayAwake);
  const ticking = setInterval(draw, 250);
  draw();
  openSheet(
    'Blind clock',
    (close) => [
      h('div', { class: 'clock' }, label, blinds, time, next, news),
      h('div', { class: 'clock-controls' }, back, pause, skip),
      h(
        'p',
        { class: 'aside' },
        'Closing this keeps the clock running.',
        h(
          'button',
          {
            type: 'button',
            class: 'link',
            onclick: () => {
              store(null, id);
              close();
            },
          },
          'End the clock',
        ),
      ),
    ],
    {
      className: 'clock-sheet',
      onClose: () => {
        closed = true;
        clearInterval(ticking);
        document.removeEventListener('visibilitychange', stayAwake);
        void lock?.release();
        void audio?.close();
        onChange();
      },
    },
  );
}
