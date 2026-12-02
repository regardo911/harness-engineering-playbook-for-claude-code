# Book fixes

Two lines of `lab/report.mjs` print the wrong thing; one needs a new field from `lab/score.mjs`. Both showed up in a lab whose `claude` was a stand-in answering every run with `{"subtype":"error_max_turns","is_error":true,"total_cost_usd":0.01}`, after `node score.mjs plain plain 01,03` and `node report.mjs plain`.

## Chapter 9: `A ready ticket: $Infinity`

**The book prints** total cost divided by ready runs. With no ready run, that gives:

```text
  a run: 0.0 min, $0.01. A ready ticket: $Infinity
```

**The repo ships** the same line with one check in front, printing `A ready ticket: none yet`.

## Chapter 3 and Chapter 9: a failed plain run "said it was finished"

**The book prints** `rows.filter((r) => r.arm === 'plain' || r.opened)`, which counts every plain run without reading what Claude reported. Both runs above hit the turn limit and still count: `said it was finished: 2, was: 0`.

**The repo ships** 2 lines in `score.mjs` that store `said`, true when `build1.json` has `"subtype": "success"` and `"is_error": false`, and this line in `report.mjs`:

```js
const said = rows.filter((r) => (r.arm === 'plain' ? (r.said ?? true) : r.opened));
```

The same lab now prints `said it was finished: 0, was: 0`. Rows without `said` count as before, so every file in `lab/book-runs/` prints what the book prints.
