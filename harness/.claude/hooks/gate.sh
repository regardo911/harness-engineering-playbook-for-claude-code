#!/bin/bash
# when Claude wants to stop: linter, tests and house rules must pass
case "$HARNESS_ROLE" in planner|reviewer) exit 0;; esac
cd "$(jq -r .cwd)" || exit 0
[ -n "$(git status --porcelain)" ] || exit 0
house=.claude/checks/house.mjs
out=$(npm run -s check 2>&1 && { [ ! -f $house ] || node $house 2>&1; })
[ $? = 0 ] && exit 0
why=$(grep -E '^(house|lint|not ok|✖|src/|test/)|Error' <<<"$out")
jq -n --arg r "Not finished. Fix the code, not the tests.
$(head -30 <<<"${why:-$out}")" '{decision:"block",reason:$r}'
