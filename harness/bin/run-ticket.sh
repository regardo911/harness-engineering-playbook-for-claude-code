#!/bin/bash
# bin/run-ticket.sh <ticket.md> <name>: a ticket in, a pull request out
# OFF="plan review" leaves parts out, for the scoreboard
set -u
ticket=$(cd "$(dirname "$1")" && pwd)/$(basename "$1"); name=$2
here=$(cd "$(dirname "$0")" && pwd)
source "$here/lib.sh"; source "$here/plan.sh"
[ -f "$here/review.sh" ] && source "$here/review.sh"
run=${RUN_DIR:-$top/../runs/$name}; wt=${WT:-$top/../wt/$name}
mkdir -p "$run"; run=$(cd "$run" && pwd)

say "worktree from ${FROM:-main}"
git worktree add -q -f -B "$name" "$wt" "${FROM:-main}" || exit 1
cd "$wt" || exit 1
cp "$ticket" ticket.md
base=$(git rev-parse HEAD)

extra=''
if is_on plan; then
  make_plan || stop "no plan"
  skills=$(jq -r '.skills | join(", ")' plan.json)
  extra="Then read plan.json: write one test for each finish line and
each handbook row that applies."
  [ -n "$skills" ] && extra="First load these skills with the Skill
tool: $skills. $extra"
fi

build() { # build <round> <prompt>: every round is a fresh session
  say "build, round $1"
  ask builder "$run/build$1.json" 3 --permission-mode acceptEdits \
    --tools "Bash,Read,Edit,Write,Skill" <<<"$2"
  if gate; then say "gate passed"; else say "gate failed"; fi
}

build 1 "Implement the ticket in ticket.md in this repository. Follow
CLAUDE.md. When you are finished, \`npm run check\` must pass. $extra"

[ -n "$(git status --porcelain)" ] || stop "nothing changed"
grep -q '^loaded .* builder' "$run/loaded.log" 2> /dev/null ||
  stop "the harness did not load: is it committed on ${FROM:-main}?"

verdict=none
if is_on review && [ -f "$here/review.sh" ]; then review_loop; fi

gate; code=$?
git add -A; git commit -qm "$(head -1 ticket.md | sed 's/^# //')"
[ $code = 0 ] || stop "the gate fails, see $run/check.txt"
[ $verdict = send_back ] && stop "sent back 3 times, see $run"
say "ready: gate 0, verdict $verdict"
[ -n "${PUSH:-}" ] || exit 0
git push -q -u origin "$name" && say "pushed"
gh pr create --fill --head "$name" && say "pull request opened"
