#!/bin/bash
# proof that the harness loaded, and the notes of the session before
cwd=$(jq -r .cwd)
if [ -n "$HARNESS_LOG" ]; then
  echo "loaded $(date +%H:%M:%S) $HARNESS_ROLE" >> "$HARNESS_LOG"
fi
[ -f "$cwd/progress.md" ] && head -c 4000 "$cwd/progress.md"
exit 0
