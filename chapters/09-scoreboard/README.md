# Chapter 9: The second column

## Rerun and compare

Needs your Claude Code login, about 40 minutes:

```bash
cd ~/harness-lab
node score.mjs harness harness
node score.mjs harness harness 01,05,09 2
node report.mjs plain harness
jq -r 'select(.loaded | not) | .id' harness.jsonl
```

The last line prints nothing when every run counts. Then one part off. Each `FROM=` names a branch of `gearshed/` you make without that part; for the skills, also take the lines that name them out of `CLAUDE.md`:

```bash
OFF=review node score.mjs no-review harness "" 3
OFF=plan   node score.mjs no-plan harness "" 3
FROM=no-hooks  node score.mjs no-hooks harness
FROM=no-skills node score.mjs no-skills harness
FROM=no-rules  node score.mjs no-rules harness
```

After the skills run, `grep -l '^skill ' runs/no-skills-*/loaded.log` must print nothing. If it prints a run, the cut did not take: score it in a second lab (the chapter's step 3).

## The unseen four

The book prints only the scores for tickets 11 to 14. These are the commands:

```bash
node score.mjs held harness 11,12,13,14 3
node score.mjs held-plain plain 11,12,13,14 3
```

`scoreboard.md` and `failure-log.md` here are the author's. With `lab/book-runs/*.jsonl` copied into the lab, `node report.mjs book-harness harness` puts the author's column beside yours.
