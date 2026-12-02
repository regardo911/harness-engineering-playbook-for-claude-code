# Failure log

| What happened | What would have caught it | What I changed |
|---|---|---|
| Builder's own test agreed with the wrong code (GS-06) | tests by somebody else | `reviewer.md` writes its own |
| Skills named in CLAUDE.md, none loaded | a log of loads | `skill-log.sh`, and a line in the prompt |
| Correct complaint dropped over a page reference | testing the checker | `check-verdict.mjs` matches one sentence |
| Cost counted twice after `--resume` | adding it up by hand | a fresh session each round |
| Builder changed nothing, run said ready | a check that something changed | `stop "nothing changed"` |
| Parts script found no list and said all done | check that the list exists | `stop "no parts in progress.md"` |
| 39 refused shell calls in 10 builds | counting `permission_denials` | 2 lines in CLAUDE.md |
| Seven hidden tests stricter than the ticket | reading every failure twice | the tests |
| A notice rule pulled into GS-02 and GS-09 | switching the plan off | Chapter 11 |
