# Chapter 5: A ticket in, a pull request out

The builder: one command takes a ticket and ends on `ready` with a branch whose tests pass, or on `stopped:` and the reason.

![The 6 steps of run-ticket.sh, each beside its line in steps.log.](../../docs/images/one-run.png)

## Copy it in

From this repo:

```bash
G=~/harness-lab/gearshed
mkdir -p $G/bin $G/.github/workflows
cp harness/bin/lib.sh harness/bin/plan.sh harness/bin/check-plan.mjs harness/bin/run-ticket.sh $G/bin/
cp harness/plan.schema.json $G/
cp harness/.claude/hooks/gate.sh harness/.claude/hooks/session-start.sh $G/.claude/hooks/
cp chapters/05-ticket-in-pull-request-out/settings.json $G/.claude/
grep -v house.mjs harness/.github/workflows/check.yml > $G/.github/workflows/check.yml
cp harness/.gitignore $G/
cd $G && git add -A && git commit -m "the builder" && git push
```

The CI file gets its house-check line in Chapter 6.

## Run one ticket

Needs your Claude Code login. In `~/harness-lab/gearshed`:

```bash
bin/run-ticket.sh ../tickets/06.md gs-06
```

With no reviewer yet, the last line is `ready: gate 0, verdict none`. Read the change with `git diff main...gs-06 -- src test docs`. For a real pull request, point `origin` at an empty GitHub repository, push `main`, and add one word (needs `gh`):

```bash
PUSH=1 bin/run-ticket.sh ../tickets/01.md gs-01
```

**Checkpoint:** one ticket in, a branch with passing tests out, no typing between, last line `ready`. On your own project, Chapter 12's `install.sh` does this copying for you.
