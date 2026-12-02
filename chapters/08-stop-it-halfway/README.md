# Chapter 8: Stop it halfway

## The big ticket, one part a session

```bash
cp harness/bin/run-parts.sh ~/harness-lab/gearshed/bin/
cd ~/harness-lab/gearshed && git add -A && git commit -m "parts" && git push
bin/run-parts.sh ../tickets/10.md gs-10
```

Needs your Claude Code login. 30 seconds into `session 2`, press Ctrl-C, then type the same line again. The log shows a new session with the same number of open parts as before the stop, then `part done`.

The dollar cap: `CAP=0.05 bin/run-parts.sh ../tickets/04.md cap-test` ends with `the limit is 0.05`.
