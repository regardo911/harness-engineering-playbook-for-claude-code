// report.mjs on the author's rows prints what the book prints; the two fixes
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, readFileSync, readdirSync, writeFileSync }
  from 'node:fs';
import { join } from 'node:path';
import { lab, repo, run, tmp } from './helpers.mjs';

// report.mjs reads <label>.jsonl from its own folder, so give the
// author's files the labels the book prints
const dir = tmp();
copyFileSync(join(repo, 'lab/report.mjs'), join(dir, 'report.mjs'));
for (const f of readdirSync(join(repo, 'lab/book-runs'))) {
  if (f.endsWith('.jsonl')) {
    copyFileSync(join(repo, 'lab/book-runs', f), join(dir, f.slice(5)));
  }
}
const report = (...labels) => {
  const r = run('node', ['report.mjs', ...labels], { cwd: dir });
  assert.equal(r.code, 0, r.err);
  return r.out;
};

const ch3 = `| Ticket | plain |
|---|---|
| GS-01 | 1 of 17 failed, 2 of 3 |
| GS-02 | 3 of 16 failed, 0 of 3 |
| GS-03 | ready, 3 of 3 |
| GS-04 | 3 of 15 failed, 0 of 3 |
| GS-05 | ready, 2 of 3 |
| GS-06 | 1 of 13 failed, 0 of 3 |
| GS-07 | 1 of 11 failed, 0 of 3 |
| GS-08 | 1 of 10 failed, 0 of 3 |
| GS-09 | ready, 1 of 3 |
| GS-10 | 2 of 22 failed, 0 of 3 |

plain
  first run: 3 of 10 ready (11% to 60%)
  all runs: 8 of 30 ready
  ready 3 times out of 3: 1 of 10 tickets
  said it was finished: 30, was: 8
  a run: 1.3 min, $0.02. A ready ticket: $0.08
`;

const ch9 = `| Ticket | plain | harness |
|---|---|---|
| GS-01 | 1 of 17 failed, 2 of 3 | ready, 3 of 3 |
| GS-02 | 3 of 16 failed, 0 of 3 | 1 of 16 failed, 1 of 3 |
| GS-03 | ready, 3 of 3 | check failed, 2 of 3 |
| GS-04 | 3 of 15 failed, 0 of 3 | ready, 3 of 3 |
| GS-05 | ready, 2 of 3 | ready, 3 of 3 |
| GS-06 | 1 of 13 failed, 0 of 3 | ready, 3 of 3 |
| GS-07 | 1 of 11 failed, 0 of 3 | ready, 3 of 3 |
| GS-08 | 1 of 10 failed, 0 of 3 | ready, 2 of 3 |
| GS-09 | ready, 1 of 3 | ready, 2 of 3 |
| GS-10 | 2 of 22 failed, 0 of 3 | ready, 3 of 3 |

plain
  first run: 3 of 10 ready (11% to 60%)
  all runs: 8 of 30 ready
  ready 3 times out of 3: 1 of 10 tickets
  said it was finished: 30, was: 8
  a run: 1.3 min, $0.02. A ready ticket: $0.08

harness
  first run: 8 of 10 ready (49% to 94%)
  all runs: 25 of 30 ready
  ready 3 times out of 3: 6 of 10 tickets
  said it was finished: 27, was: 25
  a run: 13.2 min, $0.38. A ready ticket: $0.45

flips
  first run: 6 up, 1 down, p = 0.125
  most of its runs: 6 up, 0 down, p = 0.031
`;

test('the Chapter 3 board, byte for byte', () => {
  assert.equal(report('plain'), ch3);
});

test('the Chapter 9 board, byte for byte', () => {
  assert.equal(report('plain', 'harness'), ch9);
});

test('Chapter 9, one part off and the unseen four', () => {
  const has = (label, ...lines) => {
    const out = report(label);
    for (const l of lines) assert.ok(out.includes(l), `${label}: ${l}`);
  };
  has('no-review', 'all runs: 21 of 30 ready', 'said it was finished: 30, was: 21',
    'a run: 5.9 min, $0.24.');
  has('no-plan', 'all runs: 30 of 30 ready', 'said it was finished: 29, was: 29',
    'a run: 10.3 min, $0.25.');
  has('no-hooks', 'first run: 8 of 10 ready', 'said it was finished: 10, was: 8',
    'a run: 11.2 min, $0.36.');
  has('no-skills', 'first run: 6 of 10 ready', 'said it was finished: 9, was: 6',
    'a run: 14.2 min, $0.41.');
  has('no-rules', 'first run: 9 of 10 ready', 'said it was finished: 9, was: 8',
    'a run: 13.2 min, $0.32.');
  has('held-plain', 'all runs: 5 of 12 ready');
  has('held', 'all runs: 10 of 12 ready');
  has('held-noplan', 'all runs: 10 of 12 ready');
});

test('Chapter 11: lean, tuned and the bigger model', () => {
  const has = (label, ...lines) => {
    const out = report(label);
    for (const l of lines) assert.ok(out.includes(l), `${label}: ${l}`);
  };
  has('lean', 'all runs: 23 of 30 ready', 'said it was finished: 27, was: 22',
    '$0.22.');
  has('tuned', 'all runs: 28 of 30 ready');
  has('no-plan', 'A ready ticket: $0.25');
  has('sonnet-plain', 'all runs: 18 of 30 ready', 'A ready ticket: $0.39');
  has('sonnet-noplan', 'first run: 9 of 10 ready', 'A ready ticket: $0.85');
  has('sonnet-harness', 'first run: 8 of 10 ready');
});

// BOOK-FIXES.md, Chapter 9: with no ready run the book's line printed $Infinity
test('a label with no ready run prints none yet', () => {
  const rows = readFileSync(join(dir, 'plain.jsonl'), 'utf8').trim()
    .split('\n').filter((l) => !JSON.parse(l).ready).join('\n');
  writeFileSync(join(dir, 'none.jsonl'), `${rows}\n`);
  const out = report('none');
  assert.match(out, /A ready ticket: none yet$/m);
  assert.ok(!out.includes('Infinity') && !out.includes('NaN'));
});

// BOOK-FIXES.md, Chapters 3 and 9: a plain run counts as "said it was
// finished" only when claude reported success
test('score.mjs stores said from build1.json, report.mjs counts it', () => {
  const l = lab();
  const score = (label, result) => run('node',
    ['score.mjs', label, 'plain', '01'],
    { cwd: l.dir, env: result ? { FAKE_RESULT: result } : {} });
  score('turns', '{"type":"result","subtype":"error_max_turns",'
    + '"is_error":true,"total_cost_usd":0.01}');
  // the shape claude -p gives when it is not logged in
  score('login', '{"type":"result","subtype":"success","is_error":true,'
    + '"result":"Not logged in · Please run /login","total_cost_usd":0}');
  score('done');
  const row = (label) => JSON.parse(
    readFileSync(join(l.dir, `${label}.jsonl`), 'utf8'));
  assert.equal(row('turns').said, false);
  assert.equal(row('login').said, false);
  assert.equal(row('done').said, true);
  const said = (label) => run('node', ['report.mjs', label], { cwd: l.dir })
    .out.match(/said it was finished: (\d+), was: (\d+)/).slice(1);
  assert.deepEqual(said('turns'), ['0', '0']);
  assert.deepEqual(said('done'), ['1', '0']);
});

// the book prints the unseen four's results and not the command that made
// them; this is that command, run once each arm with the stand-in
test('tickets 11 to 14 score under their own label, both arms', () => {
  const l = lab({ plain: false });
  for (const [label, arm] of [['held-plain', 'plain'], ['held', 'harness']]) {
    const r = run('node', ['score.mjs', label, arm, '11,12,13,14'],
      { cwd: l.dir });
    assert.equal(r.code, 0, r.err);
    const rows = readFileSync(join(l.dir, `${label}.jsonl`), 'utf8')
      .trim().split('\n').map((x) => JSON.parse(x));
    assert.deepEqual(rows.map((x) => x.id).sort(), ['11', '12', '13', '14']);
    assert.ok(rows.every((x) => x.arm === arm && x.ready === false));
  }
  // the stand-in writes no plan, so the harness arm stops where it should
  const steps = readFileSync(join(l.dir, 'runs/held-11-1/steps.log'), 'utf8');
  assert.match(steps, /held-11-1 stopped: no plan$/m);
});
