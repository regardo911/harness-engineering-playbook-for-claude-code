#!/bin/bash
# bin/pick-up.sh: takes every issue with the label, oldest first
# Each one becomes a ticket, a run and a comment on the issue
set -u
label=${LABEL:-agent}
here=$(cd "$(dirname "$0")" && pwd)
top=$(git rev-parse --show-toplevel)
mkdir -p "$top/../tickets"
list=$(gh issue list --label "$label" --state open --limit 20 \
  --json number,title,body,author)
jq -c 'sort_by(.number)[]' <<<"$list" | while read -r issue; do
  n=$(jq -r .number <<<"$issue")
  who=$(jq -r .author.login <<<"$issue")
  case " ${TRUSTED:-} " in
    *" $who "*) ;;
    *) echo "issue $n: $who is not in TRUSTED, skipped"; continue ;;
  esac
  ticket="$top/../tickets/issue-$n.md"
  jq -r '"# \(.title) (#\(.number))\n\n\(.body)"' \
    <<<"$issue" > "$ticket"
  if ! grep -q '^- ' "$ticket"; then
    gh issue comment "$n" --body "No finish lines. Add a list."
    gh issue edit "$n" --remove-label "$label"
    continue
  fi
  gh issue edit "$n" --remove-label "$label" --add-label working
  if PUSH=1 "$here/run-ticket.sh" "$ticket" "issue-$n" < /dev/null; then
    gh issue edit "$n" --remove-label working --add-label review-me
  else
    last=$(tail -1 "$top/../runs/issue-$n/steps.log")
    gh issue comment "$n" --body "Stopped: $last"
    gh issue edit "$n" --remove-label working --add-label needs-a-person
  fi
done
