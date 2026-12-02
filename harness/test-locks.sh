t() { jq -n --arg c "$1" '{tool_input:{command:$c}}' |
  .claude/hooks/no-prod.sh; echo "$1: exit $?"; }
t './deploy.sh production'
t 'git push origin main'
t 'git push -u origin gs-06'
t 'npm test'
