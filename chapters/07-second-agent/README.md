# Chapter 7: The second agent

A reviewer with its own tests, which quotes the rule it says was broken.

```bash
G=~/harness-lab/gearshed
mkdir -p $G/.claude/agents
cp harness/.claude/agents/reviewer.md $G/.claude/agents/
cp harness/verdict.schema.json harness/stryker.config.json $G/
cp harness/bin/review.sh harness/bin/check-verdict.mjs harness/bin/review-only.sh $G/bin/
cd $G && git add -A && git commit -m "reviewer" && git push
```

On your own project, write the reviewer's edge list from your bug tracker.

## One sent back, one approved

Needs your Claude Code login. The bad change is a Chapter 3 plain run that was green and failed its hidden tests; the good one, your Chapter 6 branch:

```bash
bin/review-only.sh ../runs/plain-06-1/final.diff ../tickets/06.md bad-1
git diff main...gs-06b -- src test docs CHANGELOG.md > ../good.patch
bin/review-only.sh ../good.patch ../tickets/06.md good-1
```

**Checkpoint:** the bad change comes back with the broken line quoted and exit 1, the good one approved with exit 0. Repeat under new names (`bad-2`, `good-2`); a used name stops at `fatal: cannot force update the branch`. Run Stryker yourself, on a branch.
