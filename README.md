# Harness Engineering Playbook for Claude Code

**A harness on your own project that turns a ticket into a reviewed branch, and a before-and-after score that proves it works.**

Companion code to the book *Harness Engineering Playbook for Claude Code* · [youcanbuildthings.com](https://youcanbuildthings.com)

The book's scripts, config files and tickets are here, in the folders it names, with the practice app. You build a lab, score plain Claude Code, add the harness, and score again. The *harness* is the files around Claude Code that decide what it reads, what it may touch and who checks its work (Chapter 2). *The lab* is the folder `setup.sh` builds, with Gearshed, the practice app, inside (Chapter 3). *Hidden tests* are tests the agent can't read, and they score every run (Chapter 3).

## Start here

### I'm starting the book

```bash
git clone https://github.com/regardo911/harness-engineering-playbook-for-claude-code.git
cd harness-engineering-playbook-for-claude-code
PLAIN_ONLY=1 bash lab/setup.sh ~/harness-lab
cd ~/harness-lab/gearshed && npm run check
```

You'll see `lab ready in /Users/you/harness-lab`, then `lint: 26 files ok` and 20 passing tests. Next: [Chapter 2](chapters/02-map-your-harness/) and [Chapter 3](chapters/03-starting-score/). Get your plain score before you write a single rule; every later number is measured against it.

### I want the harness on my own project

From this folder:

```bash
git -C ~/code/my-project tag plain
bash template/install.sh ~/code/my-project
```

1. Fill in every `[bracket]` it lists after `still to fill in:`.
2. Write one handbook page in `docs/handbook/`.
3. Add a `check` script to `package.json` that runs the linter and tests.
4. Commit and push `main`, the branch every run starts from.

Then run one ticket, a Markdown file with finish lines (needs your Claude Code login):

```bash
cd ~/code/my-project
bin/run-ticket.sh ../tickets/<your-ticket>.md try-1
```

It ends on `ready: gate 0, verdict approve` with a branch to read, or `stopped:` and the reason. More in [Chapter 12](chapters/12-every-project/).

### I finished the book and just want the files

See [the copy table](#the-copy-table).

## The copy table

Each chapter folder has the exact `cp` lines.

| Ch. | In this repo | Where it goes |
|---|---|---|
| 2 | `lab/map.sh` | your project's parent folder |
| 3 | `lab/`, `gearshed/` | stays; `setup.sh` builds the lab from them |
| 3, 9, 11 | `lab/book-runs/*.jsonl` | `~/harness-lab`, for the author's boards |
| 4 | `CLAUDE.md`, skills, `skill-log.sh`, [its `settings.json`](chapters/04-rules-and-skills/settings.json) | `~/harness-lab/gearshed/` |
| 5 | 4 scripts in `bin/`, `plan.schema.json`, 2 hooks, `check.yml`, `.gitignore`, [its `settings.json`](chapters/05-ticket-in-pull-request-out/settings.json) | `~/harness-lab/gearshed/` |
| 6 | `after-edit.sh`, `no-prod.sh`, `house.mjs`, `settings.json`, `CLAUDE.md`, `check.yml`, `test-locks.sh` | `~/harness-lab/gearshed/` |
| 7 | `reviewer.md`, `verdict.schema.json`, `stryker.config.json`, `review.sh`, `check-verdict.mjs`, `review-only.sh` | `~/harness-lab/gearshed/` |
| 8 | `run-parts.sh` | `~/harness-lab/gearshed/bin/` |
| 9, 10, 11 | the author's scoreboard, failure log, `portfolio/`, `keep-or-cut.md` | stays, next to yours |
| 12 | `template/`, `second/` | your template repository; Nudge in `~/code/` |

Harness files are under `harness/`.

![One run of ticket GS-06 from worktree to ready, and the author's scores: 8 of 30 runs ready plain, 25 of 30 with the harness.](docs/images/hero.png)

## Chapter map

| Ch. | You build | The command | Success |
|---|---|---|---|
| 1 | nothing; read it | `cat lab/book-runs/harness-06-1/steps.log` | Chapter 1's run log |
| [2](chapters/02-map-your-harness/) | `harness-map.md` | `bash ../map.sh` | an answer on every row |
| [3](chapters/03-starting-score/) | the lab, your plain score | `node score.mjs plain plain`, then `node report.mjs plain` | a board of 10 tickets |
| [4](chapters/04-rules-and-skills/) | `CLAUDE.md`, 3 skills | `cat $HARNESS_LOG` | a `skill` line per task |
| [5](chapters/05-ticket-in-pull-request-out/) | the builder | `bin/run-ticket.sh ../tickets/06.md gs-06` | last line `ready` |
| [6](chapters/06-locks/) | hooks and locks | `bash test-locks.sh` | exit 2, 2, 0, 0 |
| [7](chapters/07-second-agent/) | the reviewer | `bin/review-only.sh <patch> ../tickets/06.md bad-1` | exit 1 bad, 0 good |
| [8](chapters/08-stop-it-halfway/) | parts, a dollar cap | `bin/run-parts.sh ../tickets/10.md gs-10` | it restarts at the open part |
| [9](chapters/09-scoreboard/) | your second column | `node report.mjs plain harness` | 2 columns |
| [10](chapters/10-get-paid/) | portfolio, offer | the 3 scrub lines | both scores found in a minute |
| [11](chapters/11-tune-up/) | the tune-up | `bash test-locks.sh`, then one part off | a line in `keep-or-cut.md` |
| [12](chapters/12-every-project/) | a second project | `bash template/install.sh <project>` | a pull request or a comment |

## How a run works

`bin/run-ticket.sh` has Claude plan and build in a copy of your project, and scripts close each step: `check-plan.mjs` the plan, `gate` the build, `check-verdict.mjs` the review.

![The 6 steps of run-ticket.sh, each beside its line in steps.log.](docs/images/one-run.png)

## What it needs

- git, bash and jq.
- Node 20.11 or later.
- perl (built into macOS), for the stall alarm in `lib.sh`.
- Claude Code with your own login, for the scripts that call a model: `score.mjs`, `bin/run-ticket.sh`, `review-only.sh`, `run-parts.sh` and `pick-up.sh`.
- `gh`, logged in, for the pull requests in Chapters 5 and 12.

Run Claude Code in your lab or your own project. `harness/` and `template/` carry live hooks that run `npm run check`, so a session opened inside them can't stop once a file changes: the Stop hook says "Not finished" with no error to fix.

## Fixes and license

A command that doesn't do what the book says is worth an issue, with its output. [BOOK-FIXES.md](BOOK-FIXES.md) has the 2 changes made so far.

MIT license. Educational software, provided as-is, with no warranty.
