# ChipRatio

**How many chips does everyone get, and what’s a red worth?** Say who’s playing and for how much. ChipRatio deals the answer.

[**Open ChipRatio**](https://chipratio.pages.dev)

![Six players, a cash game, $20 each, from a case of 500 chips. Each player gets 20 white, 10 red, 3 blue and 2 green.](public/og.jpg)

[![CI](https://github.com/KarthikSubramanian07/ChipRatio/actions/workflows/ci.yml/badge.svg)](https://github.com/KarthikSubramanian07/ChipRatio/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-0b6a49.svg)](LICENSE)
![Runtime dependencies: 0](https://img.shields.io/badge/runtime%20deps-0-0b6a49)

`poker` `chip-calculator` `home-game` `cash-game` `tournament` `blind-structure` `typescript` `vite` `cloudflare-pages`

## What it does

- **One sentence instead of a form.** Tap a green word to change it. There is an answer on screen before you touch anything.
- **Stacks you can copy.** The chips are drawn the way they should stand in front of each player.
- **Prices people use.** 10¢, 50¢, $1, $5. Never 28¢, and every chip is a whole number of the one below it, so there is always change.
- **A choice of blinds.** Slower, classic or faster, each with its own stacks.
- **Tournaments that end on time.** Say how long the evening is. You get a starting stack, blind levels, when to trade in the small chips, and a clock that survives a locked phone.
- **The end of the night.** Count a stack to see what to pay out.
- **One link.** “Send to the group” shares a message and a link that opens the same table.

Free, no ads, no signup. Nothing you enter leaves your browser.

## How it picks

The engine is plain TypeScript without dependencies, in `src/engine`.

```
 players, buy-in, chips
          │
          ▼
   playable()        colors everyone can have at least one of
          │
          ▼
   worths.ts         value ladders that work together: 5¢ 25¢ $1 $5 · 10¢ 50¢ $1 $5 …
          │          (printed numbers keep their ratios)
          ▼
   deal.ts           every stack that adds up exactly, scored like a host would
          │
          ▼
   solve()           the best stack for each blind size, near 100 big blinds deep
          │
          ▼
   blinds.ts         tournaments only: levels that finish in the time you have
```

A stack scores well when it has 25 to 40 chips (17 to 30 in a tournament), enough small ones to post blinds, three or four colors, and counts that come off a rack in fives. Money is counted in whole cents, so nothing is ever rounded.

If a case can’t make the buy-in, ChipRatio shows the closest stack, says so, and names the largest table that does work.

## Look

Besley for the sentence, Host Grotesk for everything else, both served from the site itself. The page stays black and white; the felt and the chips are the color. Chips are drawn in SVG by [`src/ui/chips.ts`](src/ui/chips.ts), with no images. Dark mode follows the system.

## Run it

```bash
npm install
npm run dev      # local server
npm run check    # types, lint, format, tests
npm run feel     # prints real splits, to judge by eye after an engine change
npm run build    # production build in dist/
npm run deploy   # build and publish to Cloudflare Pages
```

Node 22 or newer.

```
src/engine/    the math, no DOM
src/ui/        sentence, chips, sheets, clock
src/           cases, money, palette, share links, clock time
src/agent/     Markdown negotiation, shared with functions/
functions/     Cloudflare Pages middleware: Markdown and real 404s
public/        fonts, icons, llms.txt and Markdown twins of every page
```

## Contributing

Issues and pull requests are welcome. Write it short and plain, and run `npm run check` first. If you touch the engine, run `npm run feel` too and read a few answers out loud.

## License

[MIT](LICENSE). The fonts are under the [SIL Open Font License](public/fonts/OFL.txt). If ChipRatio saved your poker night, [buy me a coffee](https://buymeacoffee.com/winnerkarthik).
