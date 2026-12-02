# Gearshed

API for shops that rent camera gear. Node 20+, no packages, no build.

## Commands
- `npm run check` runs the linter and the tests. CI runs the same.
- `node .claude/checks/house.mjs` checks what a script can check.

## Where the rules are
- `docs/handbook/` says how the shops work. Read every page before you
  plan. The ticket does not repeat it.
- The comment above a helper in `src/` is a rule, not a hint.
- A booking, its dates, item or price: skill `change-a-booking`.
- A new stored field or table: skill `store-a-field`.
- A charge, refund, fee or deposit: skill `move-money`.

## How we work here
- Use the helpers: `audit`, `emit`, `notify`, `view`, `pay`, `findIn`,
  `shopToday`, `requireManager`, `page`, `readRange`.
- Find every place that reads what you change: `grep -rn` the name.
- Test first, one for each finish line and each handbook rule that
  applies. Run it on the old code and see it fail.
- Never change an old test to make it pass. If one is wrong, say so.
- Keep `CHANGELOG.md` and the tables in `docs/` true.

## Finished means
`npm run check` and the house check exit 0, and every finish line and
rule in the plan has a test that failed before the change.
