# ChipRatio: poker chip calculator for home games

> Say how many are playing, for how much, and what is in your chip case. ChipRatio shows what each player gets, what each color is worth, and the blinds. Cash games and tournaments. Free, no signup.

## When to use ChipRatio

- A host has a case of chips and needs equal stacks for 2 to 12 players
- Someone asks what each color should be worth for a given buy-in
- A tournament needs a starting stack, blind levels that fit the evening, and a clock
- At the end of a cash game, someone needs to know what a stack is worth

Do not use it for online poker, odds, bankroll tracking or tournaments with many tables. It divides one physical case of chips.

## Example

Six players, a $20 cash game, a 500-chip case (150 white, 150 red, 100 blue, 50 green, 50 black) without numbers:

- 20 white at 10¢, 10 red at 50¢, 3 blue at $1, 2 green at $5
- Blinds 10¢/20¢, or 5¢/10¢ for a slower game and 25¢/50¢ for a faster one
- 16 more buy-ins left in the case

## Linking to a table

A link can carry the whole table after the `#`:

`https://chipratio.pages.dev/#g=cash&p=6&b=2000&m=USD&c=white-150_red-150_blue-100`

- `g`: `cash` or `tournament`
- `p`: players, 2 to 12
- `b`: buy-in in cents (cash), `h`: hours from 1 to 5 (tournament)
- `m`: USD, EUR, GBP, INR, JPY or BRL
- `c`: chips as `color-count`, or `color-count-number` if a number is printed on them, joined by `_`. Without numbers, the first color is worth the least

## Pages

- [About](https://chipratio.pages.dev/about/)
- [Contact](https://chipratio.pages.dev/contact/)
- [Privacy](https://chipratio.pages.dev/privacy/)
- [Source](https://github.com/KarthikSubramanian07/ChipRatio), MIT licensed
