# Chapter 4: Rules, skills and the skill log

**What you build:** a `CLAUDE.md` of about 30 lines, 3 skills you have watched load, and a tool list of 5.

The book's way is to write your own from your Chapter 3 misses. Copying the author's gives you the author's setup; your scores will differ. From this repo:

```bash
mkdir -p ~/harness-lab/gearshed/.claude/hooks
grep -v house.mjs harness/CLAUDE.md > ~/harness-lab/gearshed/CLAUDE.md
cp -R harness/.claude/skills ~/harness-lab/gearshed/.claude/
cp harness/.claude/hooks/skill-log.sh ~/harness-lab/gearshed/.claude/hooks/
cp chapters/04-rules-and-skills/settings.json ~/harness-lab/gearshed/.claude/
cd ~/harness-lab/gearshed
cp ../perms.json .
git add -A && git commit -m "rules, skills" && git push
```

`grep -v` holds the house-check line back until Chapter 6. This folder's `settings.json` is the one the chapter prints, with only the `Skill` hook.

## Watch a skill load

Needs your Claude Code login. After each small task you give Claude, `cat $HARNESS_LOG` shows a line like `skill change-a-booking builder`.

On your project, write one `CLAUDE.md` line per miss saying where its rule is, and one skill per kind of ticket that missed.
