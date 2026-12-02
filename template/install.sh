#!/bin/bash
# install.sh <project>: puts the harness into a project
# A file that is already there stays. Run it from the template folder
set -e
from=$(cd "$(dirname "$0")" && pwd)
to=$(cd "$1" && pwd)
[ -d "$to/.git" ] || { echo "$to is not a git repository"; exit 1; }
cd "$from"
find . -type f ! -name install.sh ! -path './.git/*' |
while read -r f; do
  if [ -e "$to/$f" ]; then echo "kept    $f"; continue; fi
  mkdir -p "$to/$(dirname "$f")"
  cp "$f" "$to/$f"; echo "added   $f"
done
for line in ticket.md plan.json progress.md .review/; do
  grep -qxF "$line" "$to/.gitignore" 2> /dev/null ||
    echo "$line" >> "$to/.gitignore"
done
grep -q '"check"' "$to/package.json" 2> /dev/null ||
  echo "still to do: a check script in package.json"
grep -q origin/main <<<"$(git -C "$to" branch -r)" ||
  echo "still to do: push main, the checks compare with origin/main"
grep -rnE '\[[A-Za-z][^]]+\]' "$to/CLAUDE.md" "$to/.claude/agents" |
  sed 's/^/still to fill in: /' || true
