#!/bin/bash
# before each command: a person does these steps, no agent does
cmd=$(jq -r '.tool_input.command // ""')
no='(^|[ ;&|/])deploy|--force|push +-f|push .*[ :](main|master)( |$)'
no="$no|gh +pr +merge|gh +api .*(merge|protection)"
if grep -qE "$no" <<<"$cmd"; then
  echo "Refused by no-prod.sh: a person does this step." >&2
  exit 2
fi
