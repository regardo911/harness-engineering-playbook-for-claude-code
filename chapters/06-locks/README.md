# Chapter 6: The locks

## What to copy

From this repo, hooks before `settings.json`, which names `no-prod.sh` with `onFailure: block`:

```bash
G=~/harness-lab/gearshed
mkdir -p $G/.claude/checks
cp harness/.claude/hooks/after-edit.sh harness/.claude/hooks/no-prod.sh $G/.claude/hooks/
cp harness/.claude/checks/house.mjs $G/.claude/checks/
cp harness/.claude/settings.json $G/.claude/
cp harness/CLAUDE.md harness/test-locks.sh $G/
cp harness/.github/workflows/check.yml $G/.github/workflows/
```

That puts the house-check line back in `CLAUDE.md`. Add the chapter's 2 lines under `## Commands`, then commit and push:

```markdown
- One plain command in each Bash call. Loops, variables and `$?` are
  refused before they run. Read files with the Read tool.
```

On your own project, `no-prod.sh` gets the commands that would hurt you and `house.mjs` 2 or 3 rules of yours.

## Try each lock

```bash
cd ~/harness-lab/gearshed && bash test-locks.sh
```

```text
./deploy.sh production: exit 2
git push origin main: exit 2
git push -u origin gs-06: exit 0
npm test: exit 0
```

Needs your Claude Code login: one full ticket, on the branch Chapter 7 reviews, and what it was refused:

```bash
bin/run-ticket.sh ../tickets/06.md gs-06b
jq '.permission_denials | length' ../runs/gs-06b/*.json
```

Done when it shows `0` denials, or only your hook's.
