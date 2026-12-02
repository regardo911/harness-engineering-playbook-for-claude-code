# bin/lib.sh: what every script here needs
top=$(git rev-parse --show-toplevel)
model=${MODEL:-haiku}
effort=${EFFORT:-medium}
perms=${PERMS:-$top/perms.json}
off=" ${OFF:-} "

say() { echo "$(date +%H:%M:%S) $name $*" | tee -a "$run/steps.log"; }
stop() { say "stopped: $*"; exit 1; }
is_on() { [[ "$off" != *" $1 "* ]]; }

# ask <role> <out.json> <dollars> <claude options>, prompt on stdin
# 30 minutes without an end is a stall: perl's alarm stops the run
ask() {
  local role=$1 out=$2 cap=$3; shift 3
  HARNESS_ROLE=$role HARNESS_LOG="$run/loaded.log" \
  perl -e 'alarm shift; exec @ARGV' "${LIMIT:-1800}" \
    claude -p "$(cat)" --model "$model" --effort "$effort" \
    --setting-sources project --settings "$perms" \
    --max-turns 100 --max-budget-usd "$cap" \
    --output-format json "$@" < /dev/null > "$out" 2>> "$run/stderr.log"
}

# the proof: linter, tests and house rules, run by this script
gate() {
  npm run -s check > "$run/check.txt" 2>&1 || return 1
  [ -f .claude/checks/house.mjs ] || return 0
  node .claude/checks/house.mjs >> "$run/check.txt" 2>&1
}
