# bin/plan.sh: the planning step. Its proof is check-plan.mjs, exit 0
make_plan() {
  local fix='' try
  for try in 1 2 3; do
    say "plan, try $try"
    ask planner "$run/plan$try.json" 1 --permission-mode dontAsk \
      --allowedTools "Bash(grep *)" "Bash(ls *)" \
      --json-schema "$(cat "$top/plan.schema.json")" <<PROMPT
Plan the ticket in ticket.md. Change nothing. Read the code it touches
and every page in docs/handbook/. Give one row for each finish line with
the test that will prove it. Give one row for each handbook rule: copy
the sentence word for word into quote, say if it applies to this ticket,
and name the test. A page with nothing that applies still gets one row.
In skills, name the project skills that fit this ticket. $fix
PROMPT
    if fix=$(node "$top/bin/check-plan.mjs" "$run/plan$try.json"); then
      jq .structured_output "$run/plan$try.json" > plan.json
      say "plan ok"
      return 0
    fi
    say "plan refused: $(head -1 <<<"$fix")"
    fix="Your last plan was refused: $fix"
  done
  return 1
}
