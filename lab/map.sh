#!/bin/bash
# lab/map.sh: run it in a project. Prints the harness it has today
row() { # row <part> <what> <command>
  local got
  got=$(bash -c "$3" 2> /dev/null | xargs)
  echo "| $1 | $2 | ${got:-missing} |"
}
s=.claude/settings.json
echo "# Harness map: $(basename "$PWD"), $(claude --version)"
echo
echo "| Part | What | Found |"
echo "|---|---|---|"
row reads "rules file, lines" \
  "for f in CLAUDE.md AGENTS.md; do [ -f \$f ] && wc -l < \$f; done"
row reads "skills" "ls .claude/skills"
row reads "rules for people" "ls -d docs CONTRIBUTING.md"
row "can do" "own commands" "jq -r '.scripts|keys[]' package.json"
row "can do" "MCP servers" "jq -r '.mcpServers|keys[]' .mcp.json"
row "may touch" "deny rules" \
  "cat perms.json $s | jq -s 'map(.permissions.deny // [])|add|length
   | select(. > 0)'"
row "may touch" "sandbox" \
  "cat perms.json $s | jq -rs 'map(select(.sandbox.enabled))|length
   | select(. > 0) | \"on\"'"
row "may touch" "lock before a command" \
  "jq -r '.hooks.PreToolUse[].hooks[].command' $s | xargs -n1 basename"
row remembers "notes at the start" \
  "jq -r '.hooks.SessionStart[].hooks[].command' $s |
   xargs -n1 basename"
row checks "after an edit" \
  "jq -r '.hooks.PostToolUse[].hooks[].command' $s | xargs -n1 basename"
row checks "before it stops" \
  "jq -r '.hooks.Stop[].hooks[].command' $s | xargs -n1 basename"
row checks "second agent" "ls .claude/agents"
row checks "CI" "ls .github/workflows"
row stops "limit on turns or money" \
  "grep -rlE 'max-turns|max-budget' bin scripts | sort | head -3"
row score "before and after" "ls *.jsonl ../*.jsonl | head -3"
