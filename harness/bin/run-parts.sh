#!/bin/bash
# bin/run-parts.sh <ticket.md> <name>: a big ticket, one part a session
# Run the same line again after a stop. The state is in progress.md
set -u
ticket=$(cd "$(dirname "$1")" && pwd)/$(basename "$1"); name=$2
here=$(cd "$(dirname "$0")" && pwd)
source "$here/lib.sh"; source "$here/review.sh"
run=${RUN_DIR:-$top/../runs/$name}; wt=${WT:-$top/../wt/$name}
cap=${CAP:-3}
mkdir -p "$run"; run=$(cd "$run" && pwd)
[ -d "$wt" ] || git worktree add -q -b "$name" "$wt" "${FROM:-main}"
cd "$wt" || exit 1
cp "$ticket" ticket.md

base=$(git merge-base HEAD "${FROM:-main}")
open() { grep -c '^- \[ \]' progress.md; }
spent() {
  cat "$run"/*.json 2> /dev/null |
    jq -s 'map(.total_cost_usd? // 0) | add // 0 | . * 100 | round / 100'
}

if [ ! -f progress.md ]; then
  say "split into parts"
  ask builder "$run/split.json" 1 \
    --permission-mode acceptEdits <<'PROMPT'
Read ticket.md, docs/handbook/ and the code it touches. Write
progress.md and change nothing else. Three headings. "## Parts": 3 to 6
lines like "- [ ] 1. what is built (proof: name of a test)", each one
small enough for one sitting, in an order where the tests pass after
every part, the docs and the changelog in the part that needs them.
"## Decisions": one line for each choice the ticket leaves open, with
the reason. "## Next": the first step of part 1. Under 40 lines.
PROMPT
fi

grep -q '^- \[[ x]\] ' progress.md || stop "no parts in progress.md"

build() { # build <round> <prompt>, for the review at the end
  ask builder "$run/build$1.json" 2 \
    --permission-mode acceptEdits <<<"$2"
  gate || say "gate failed"
}

stuck=0
while [ "$(open)" -gt 0 ]; do
  before=$(open)
  n=$(ls "$run" | grep -c '^part')
  [ "$(jq -n "$(spent) >= $cap")" = true ] &&
    stop "$(spent) dollars spent, the limit is $cap"
  say "session $((n + 1)): $before open, $(spent) dollars so far"
  ask builder "$run/part$((n + 1)).json" 2 \
    --permission-mode acceptEdits <<'PROMPT'
Go on with the work in progress.md. Do the first open part and only
that one. Write its test first. When `npm run check` passes, tick its
box, add any decision with its reason, rewrite "## Next", and stop.
PROMPT
  if gate && [ "$(open)" -lt "$before" ]; then
    stuck=0
    git add -A
    git commit -qm "$name: part"
    say "part done, $(open) open"
  else
    stuck=$((stuck + 1))
    say "no part finished ($stuck)"
    [ $stuck -ge 2 ] && stop "stalled twice"
  fi
done
say "all parts done, $(spent) dollars spent"
review_loop
gate || stop "the gate fails, see $run/check.txt"
git add -A; git commit -qm "$name: review"
[ $verdict = approve ] || stop "sent back 3 times, see $run"
say "ready: $(spent) dollars spent"
