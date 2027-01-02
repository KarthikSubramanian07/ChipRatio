import { PAINTS } from '../palette';

// A pile of clay chips, drawn from slightly above. Every chip is a short cylinder turned
// by its own angle, so the spots around the edge never line up, as in a real pile.

const NS = 'http://www.w3.org/2000/svg';
const RX = 44;
const RY = 13;
const WIDTH = 96;
const SPOTS = 6;
const SPOT_ARC = 0.36;
const TALLEST = 236;

function svg(tag: string, attrs: Record<string, string | number>): SVGElement {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

function arc(from: number, to: number, r: number, y: number): string[] {
  const steps = 5;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = from + ((to - from) * i) / steps;
    return `${(r * RX * Math.cos(a)).toFixed(1)},${(y + r * RY * Math.sin(a)).toFixed(1)}`;
  });
}

/** Spots on the visible half of the edge. */
function edgeSpots(turn: number, thick: number): string {
  let d = '';
  for (let i = 0; i < SPOTS; i++) {
    const mid = (turn + (i * 2 * Math.PI) / SPOTS) % (2 * Math.PI);
    const from = Math.max(0, mid - SPOT_ARC / 2);
    const to = Math.min(Math.PI, mid + SPOT_ARC / 2);
    if (to - from < 0.04) continue;
    d += `M${arc(from, to, 1, 0).join('L')}L${arc(to, from, 1, thick).join('L')}Z`;
  }
  return d;
}

function faceSpots(turn: number): string {
  let d = '';
  for (let i = 0; i < SPOTS; i++) {
    const mid = turn + (i * 2 * Math.PI) / SPOTS;
    const from = mid - SPOT_ARC / 2;
    const to = mid + SPOT_ARC / 2;
    d += `M${arc(from, to, 1, 0).join('L')}L${arc(to, from, 0.74, 0).join('L')}Z`;
  }
  return d;
}

/** How thick to draw a chip so the tallest pile on the table still fits. */
export function chipThickness(tallestCount: number): number {
  return Math.min(11, TALLEST / Math.max(1, tallestCount));
}

/** `settled` chips are already on the table; the ones above them drop in. */
export function pileSvg(color: string, count: number, thick: number, settled = 0): SVGElement {
  const paint = PAINTS[color];
  const height = count * thick + RY * 2 + 2;
  const root = svg('svg', {
    viewBox: `${-WIDTH / 2} ${-RY - 1} ${WIDTH} ${height}`,
    class: 'pile-art',
    'aria-hidden': 'true',
  });
  const side = `M${-RX},0v${thick}A${RX},${RY} 0 0 0 ${RX},${thick}v${-thick}A${RX},${RY} 0 0 1 ${-RX},0Z`;
  const seam = `M${-RX},${thick}A${RX},${RY} 0 0 0 ${RX},${thick}`;
  for (let i = 0; i < count; i++) {
    const turn = (i * 2.39996 + color.length) % (2 * Math.PI);
    const lean = Math.sin(i * 12.9898 + color.length) * 0.9;
    const place = svg('g', {
      transform: `translate(${lean.toFixed(2)} ${((count - 1 - i) * thick).toFixed(2)})`,
    });
    const chip = svg('g', i < settled ? {} : { class: 'drop', style: `--i:${i - settled}` });
    chip.append(
      svg('path', { d: side, fill: paint.base }),
      svg('path', { d: edgeSpots(turn, thick), fill: paint.spot }),
      svg('path', { d: side, fill: 'url(#clay-side)' }),
      svg('path', { d: seam, fill: 'none', stroke: paint.shade, 'stroke-width': 1.1 }),
    );
    if (i === count - 1) {
      chip.append(
        svg('ellipse', { rx: RX, ry: RY, fill: paint.base }),
        svg('path', { d: faceSpots(turn), fill: paint.spot }),
        svg('ellipse', { rx: RX * 0.66, ry: RY * 0.66, fill: paint.shade, opacity: 0.55 }),
        svg('ellipse', { rx: RX * 0.63, ry: RY * 0.63, cy: 0.8, fill: paint.base }),
        svg('ellipse', { rx: RX, ry: RY, fill: 'url(#clay-face)' }),
      );
    }
    place.append(chip);
    root.append(place);
  }
  return root;
}

/** A single chip from above, for lists and pickers. */
export function dot(color: string): HTMLSpanElement {
  const el = document.createElement('span');
  el.className = 'dot';
  el.setAttribute('aria-hidden', 'true');
  el.style.setProperty('--base', PAINTS[color].base);
  el.style.setProperty('--spot', PAINTS[color].spot);
  return el;
}
