# A harness for Claude Code, measured

Same model, same 10 tickets, hidden tests the agent cannot read.

|                              | Plain | With the harness |
|------------------------------|-------|------------------|
| Runs that were ready         | 8 of 30  | 25 of 30     |
| Tickets ready 3 times of 3   | 1 of 10  | 6 of 10      |
| Said it was finished, and was| 8 of 30  | 25 of 27     |
| Cost of a ready ticket       | $0.08    | $0.45        |

Haiku 5.5, medium effort, Claude Code 2.1.327, 10 tickets on one
sample app, 3 runs each. Ready = linter and tests, the old tests, and
every hidden test.

## What is in it
A 28-line rules file, 3 skills, a plan that must quote the handbook,
a gate that will not let a session end red, locks on production
commands, and a second agent that writes its own tests. The map:
harness-map.md

## What it gets wrong
GS-02 was ready once in 3 runs. The reviewer pushed a wrong point
and the builder gave in. Row 9 of failure-log.md.

## One pull request
The ticket, the plan, the change, the review: runs/harness-06-1/

## One decision
The reviewer never sees the hidden tests. If it did, the builder would
get the answers back as feedback and the first table would mean
nothing. It costs some catches. I kept the score honest instead.

## Run it
bash lab/setup.sh ~/harness-lab && cd ~/harness-lab && node score.mjs plain plain
