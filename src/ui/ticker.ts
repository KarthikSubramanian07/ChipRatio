import { advance, isForgotten, readClock, type Clock } from '../clock';

// The one clock of this page. It counts and chimes whether or not its sheet is open, and
// follows what other tabs do with it.

const KEY = 'chipratio.clock';

let clock: Clock | null = null;
let timer: ReturnType<typeof setInterval> | undefined;
let audio: AudioContext | null = null;
/** The page hears when a clock appears or goes; the sheet hears every tick. */
let page = (): void => {};
let sheet: ((moved: boolean) => void) | null = null;

export const currentClock = (): Clock | null => clock;

function load(): void {
  const now = Date.now();
  try {
    const saved = readClock(localStorage.getItem(KEY), now);
    clock = saved && advance(saved, now);
  } catch {
    // storage is blocked: the clock in memory is all there is
  }
}

function save(): void {
  try {
    if (clock) localStorage.setItem(KEY, JSON.stringify(clock));
    else localStorage.removeItem(KEY);
  } catch {
    // storage is blocked: the clock runs, it just will not survive a reload
  }
}

function refresh(moved: boolean): void {
  clearInterval(timer);
  if (clock?.left === null) timer = setInterval(tick, 250);
  if (!clock) {
    void audio?.close();
    audio = null;
  }
  sheet?.(moved);
  page();
}

function tick(): void {
  if (!clock) return;
  const now = Date.now();
  if (isForgotten(clock, now)) return setClock(null);
  const before = clock;
  // not saved: every tab works this out from the same end time, and each one chimes
  clock = advance(clock, now);
  const moved = clock !== before;
  if (moved) {
    chime();
    navigator.vibrate?.(300);
  }
  sheet?.(moved);
}

/** Replaces the clock here and in every other tab; null ends it. */
export function setClock(next: Clock | null): void {
  const moved = clock !== null && next !== null && next.level !== clock.level;
  clock = next;
  save();
  refresh(moved);
}

/** Picks up a saved clock and calls back whenever there starts or stops being one. */
export function watchClock(onChange: () => void): void {
  page = onChange;
  load();
  refresh(false);
}

export function onTick(listener: typeof sheet): void {
  sheet = listener;
}

/** Browsers only allow sound that starts with a tap, so call this from one. */
export function allowSound(): void {
  if (typeof AudioContext !== 'undefined') audio ??= new AudioContext();
}

function chime(): void {
  if (!audio) return;
  void audio.resume(); // phones suspend it when the page is hidden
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

addEventListener('storage', (e) => {
  if (e.key !== KEY && e.key !== null) return; // null: everything was cleared
  const before = clock?.level;
  load();
  refresh(clock !== null && before !== undefined && clock.level !== before);
});
