#!/bin/bash
# lab/setup.sh <folder>: builds the practice lab
# gearshed/ the project, origin.git its remote, hidden/ the tests
# that score a run. tag plain = no harness, branch main = harness
set -e
here=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$1"
lab=$(cd "$1" && pwd -P)
[ -e "$lab/gearshed" ] && { echo "$lab/gearshed exists"; exit 1; }
fill() { # the hidden folder's real path goes into the deny rule
  sed "s#//HIDDEN#/$lab/hidden#" "$1" > "$1.new"; mv "$1.new" "$1"
}

git init -q --bare "$lab/origin.git"
git clone -q "$lab/origin.git" "$lab/gearshed" 2> /dev/null
cp -R "$here/tickets" "$here/hidden" "$here"/*.mjs "$lab/"
cp -R "$here/../gearshed/test" "$lab/hidden/old-tests"
cp "$here/perms.plain.json" "$lab/perms.json"
fill "$lab/perms.json"

cd "$lab/gearshed"
git checkout -q -b main
cp -R "$here/../gearshed/." .
git add -A; git commit -qm "gearshed"; git tag plain
if [ -z "${PLAIN_ONLY:-}" ]; then
  cp -R "$here/../harness/." .
  fill perms.json
  git add -A; git commit -qm "harness"
fi
git push -q -u origin main --tags
echo "lab ready in $lab"
