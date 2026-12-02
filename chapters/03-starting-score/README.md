# Chapter 3: Your starting score

You build the lab and score plain Claude Code on 10 tickets with tests it can't read.

## Build the lab

From this repo:

```bash
PLAIN_ONLY=1 bash lab/setup.sh ~/harness-lab
cd ~/harness-lab/gearshed && npm run check
```

You get `lab ready in …`, then `lint: 26 files ok` and 20 passing tests.

![Claude works in its own copy, kept out of hidden/, and score.mjs decides ready from 3 exit codes.](../../docs/images/the-lab.png)

## Run 10, repeat 3

Needs your Claude Code login; about 2 cents a ticket on Haiku at list price.

```bash
cd ~/harness-lab
node score.mjs plain plain
node score.mjs plain plain 01,05,09 2
node report.mjs plain
```

One line per ticket, like `01 1 no    16/17 0.8 min $0.02 house: a refund needs a manager`.

**Checkpoint:** 10 tickets on the board, each `ready` or a count of failed tests, and `of 3` after 3 of them. Every ticket at `0/1`: a hidden test file crashed, so read `runs/<name>/hidden.txt`. Every run done in 2 seconds: you're not logged in.

The author's board: `cp lab/book-runs/*.jsonl ~/harness-lab/`, then `node report.mjs book-plain plain` in the lab.

## Your own 10 tickets

`score.mjs` expects the tag `plain` in `gearshed/`, `tickets/01.md` to `10.md`, `hidden/01.test.mjs` to `10.test.mjs`, and old tests in `hidden/old-tests`. Put your project in `gearshed/` on one new commit, `git tag -f plain`, add a `check` script. For closed issues, cut the history before the fix:

```bash
git branch lab-12 <fix-commit>^
git clone --single-branch --no-tags -b lab-12 \
  "file://$PWD" ../issue-12
cd ../issue-12 && git remote remove origin
```

On Python or Go, the hidden test calls your test command:

```js
import { test } from 'node:test';
import { execSync } from 'node:child_process';
test('ticket: the tests of the merged fix pass', () => {
  execSync('cp ~/harness-lab/hidden/12/* tests/ && pytest -q',
    { cwd: process.env.REPO_ROOT });
});
```

If your tests aren't `node:test` files named `*.test.js`, change the `node --test old-tests/*.test.js` line in `score.mjs` to your test command, or no run is ever ready.
