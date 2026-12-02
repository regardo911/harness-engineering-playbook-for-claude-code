# Chapter 11: The tune-up

`harness/` holds the state Chapter 9 scored: the plan on, a 28-line `CLAUDE.md`. The author's final harness differs by 2 edits; make them when your own scores agree:

1. In `bin/lib.sh`, the plan off unless you say `OFF=none`:

   ```bash
   off=" ${OFF:-plan} "
   ```

2. In `CLAUDE.md`, under `## Commands`, keep the 2 plain-command lines from Chapter 6. `harness/CLAUDE.md` doesn't have them.

## Each month

`bash test-locks.sh` in `~/harness-lab/gearshed` prints the same 4 exit codes as last time, then the chapter's steps 3 to 7. `keep-or-cut.md` here is the author's; `book-lean`, `book-tuned` and `book-sonnet-*` in `lab/book-runs/` are the rows behind the chapter's tables.
