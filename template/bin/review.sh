# bin/review.sh: the second agent. Its proof is check-verdict.mjs
review() { # review <round>: sets $verdict and $points
  local before out try code
  git add -A; before=$(git write-tree)
  for try in 1 2; do
    say "review, round $1, try $try"
    out="$run/review$1-$try.json"
    ask reviewer "$out" 2 --agent reviewer \
      --permission-mode acceptEdits \
      --json-schema "$(cat "$top/verdict.schema.json")" \
      <<<"Review the change for ticket.md. See it with: git diff $base"
    git clean -fdxq .review; git add -A
    if [ "$before" != "$(git write-tree)" ]; then
      say "the reviewer touched the code: put back"
      git read-tree "$before"; git checkout-index -afq; git clean -fdq
    fi
    points=$(node "$top/bin/check-verdict.mjs" "$out"); code=$?
    [ $code = 2 ] || break
    say "not a whole review"
  done
  verdict=send_back
  [ $code = 0 ] && verdict=approve
  [ $code = 2 ] && points="No whole review. Check every finish line."
  say "verdict $1: $verdict"
}

review_loop() { # 3 rounds at most, then a person
  local round
  for round in 1 2 3; do
    review $round
    [ $verdict = approve ] && break
    [ $round = 3 ] && break
    build $((round + 1)) "The change in this repository implements
ticket.md. See it with git diff $base. A reviewer sent it back. For each
point write a test that fails, then fix the code. If a point is wrong,
leave the code and say which line shows it. Points:
$points"
  done
}
