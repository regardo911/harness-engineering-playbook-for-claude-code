#!/bin/bash
# one line for each skill that was loaded, not only named
[ -n "$HARNESS_LOG" ] || exit 0
skill=$(jq -r .tool_input.skill)
echo "skill $skill $HARNESS_ROLE" >> "$HARNESS_LOG"
