#!/bin/bash
# bin/review-only.sh <change.patch> <ticket.md> <name>
# Tests the reviewer: one review of a change you already have
set -u
patch=$(cd "$(dirname "$1")" && pwd)/$(basename "$1")
ticket=$(cd "$(dirname "$2")" && pwd)/$(basename "$2"); name=$3
here=$(cd "$(dirname "$0")" && pwd)
source "$here/lib.sh"; source "$here/review.sh"
run=$top/../runs/$name; wt=$top/../wt/$name
mkdir -p "$run"; run=$(cd "$run" && pwd)
git worktree add -q -f -B "$name" "$wt" "${FROM:-main}" || exit 1
cd "$wt" || exit 1
cp "$ticket" ticket.md
base=$(git rev-parse HEAD)
git apply "$patch" || stop "the patch does not apply"
if gate; then say "gate passed"; else say "gate failed"; fi
review 1
[ -n "$points" ] && echo "$points"
[ $verdict = approve ]
