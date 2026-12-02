# [project]

[One line: what it is and what it runs on.]

## Commands
- `npm run check` runs the linter and the tests. CI runs the same.
- `node .claude/checks/house.mjs` checks what a script can check.

## Where the rules are
- `docs/handbook/` holds the rules the code does not show. Read every
  page before you plan. The ticket does not repeat it.
- [A kind of change]: skill `[name]`.

## How we work here
- Use the helpers: [the ones people forget].
- Find every place that reads what you change: `grep -rn` the name.
- Test first, one for each finish line and each handbook rule that
  applies. Run it on the old code and see it fail.
- Never change an old test to make it pass. If one is wrong, say so.

## Finished means
`npm run check` and the house check exit 0, and every finish line and
rule in the plan has a test that failed before the change.
