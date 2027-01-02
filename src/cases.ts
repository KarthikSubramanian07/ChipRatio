import type { Chip } from './engine';

const chip = (color: string, count: number): Chip => ({ color, count, mark: null });

export interface Preset {
  id: string;
  label: string;
  chips: Chip[];
}

/** Cases as they are usually sold. Counts differ between brands, so each can be edited. */
export const PRESETS: Preset[] = [
  {
    id: '300',
    label: '300 chips',
    chips: [chip('white', 100), chip('red', 100), chip('green', 50), chip('black', 50)],
  },
  {
    id: '500',
    label: '500 chips',
    chips: [
      chip('white', 150),
      chip('red', 150),
      chip('blue', 100),
      chip('green', 50),
      chip('black', 50),
    ],
  },
  {
    id: '1000',
    label: '1,000 chips',
    chips: [
      chip('white', 300),
      chip('red', 300),
      chip('blue', 200),
      chip('green', 100),
      chip('black', 100),
    ],
  },
  {
    id: '200',
    label: '200 chips',
    chips: [chip('white', 50), chip('red', 50), chip('green', 50), chip('black', 50)],
  },
];

export function presetFor(chips: Chip[]): Preset | null {
  const key = (list: Chip[]) => list.map((c) => `${c.color}${c.count}`).join();
  return PRESETS.find((p) => key(p.chips) === key(chips)) ?? null;
}
