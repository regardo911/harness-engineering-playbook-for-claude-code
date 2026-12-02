#!/bin/bash
# after each edit: run the linter and show Claude what broke
cd "$(jq -r .cwd)" || exit 0
out=$(npm run -s lint --if-present 2>&1) && exit 0
tail -c 800 <<<"$out" >&2
exit 2
