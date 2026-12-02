// node score.mjs <label> <plain|harness> [01,02,...] [times]
// Runs tickets, then scores them with tests the agent cannot read.
// Changed from the book: each row also stores said. See BOOK-FIXES.md
import { spawn } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync,
  readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const lab = import.meta.dirname;
const [label, arm, ids, times = '1'] = process.argv.slice(2);
const { MODEL = 'haiku', EFFORT = 'medium', OFF = '',
  FROM = 'main', JOBS = '4' } = process.env;
const repo = join(lab, 'gearshed');
const perms = join(lab, 'perms.json');
const every = readdirSync(join(lab, 'tickets')).sort()
  .map((f) => f.slice(0, 2)).filter((id) => id <= '10');
const keep = Object.entries(process.env).filter(([k]) =>
  !/^(CLAUDE|AI_AGENT)/.test(k));

function sh(command, cwd, more = {}) {
  return new Promise((done) => {
    const p = spawn('/bin/bash', ['-c', command],
      { cwd, env: { ...Object.fromEntries(keep), ...more } });
    let out = '';
    p.stdout.on('data', (d) => { out += d; });
    p.stderr.on('data', (d) => { out += d; });
    p.on('close', (code) => done({ code, out }));
  });
}
const pick = (out, re) => [...out.matchAll(re)].map((m) => m[1]);

async function one(id, rep) {
  const name = `${label}-${id}-${rep}`;
  const wt = join(lab, 'wt', name);
  const run = join(lab, 'runs', name);
  const ticket = join(lab, 'tickets', `${id}.md`);
  mkdirSync(run, { recursive: true });
  const started = Date.now();
  if (arm === 'plain') {
    const prompt = 'Implement this ticket in this repository. When '
      + 'you are finished, `npm run check` must pass.\n\n'
      + readFileSync(ticket, 'utf8');
    writeFileSync(join(run, 'prompt.txt'), prompt);
    await sh(`git worktree add -q -f -B ${name} '${wt}' plain`, repo);
    await sh(`claude -p "$(cat '${run}/prompt.txt')" --safe-mode \
      --model ${MODEL} --effort ${EFFORT} \
      --permission-mode acceptEdits --settings '${perms}' \
      --max-turns 100 --max-budget-usd 3 --output-format json \
      < /dev/null > '${run}/build1.json' 2> '${run}/stderr.log'`, wt);
  } else {
    await sh(`bin/run-ticket.sh '${ticket}' ${name}`, repo,
      { MODEL, EFFORT, OFF, FROM, RUN_DIR: run, WT: wt,
        PERMS: perms });
  }
  const minutes = (Date.now() - started) / 60000;

  // the score: never what Claude says, always what these print
  const check = await sh('npm run check', wt);
  const hidden = await sh('node --test --test-reporter=tap '
    + `'${join(lab, 'hidden', `${id}.test.mjs`)}'`, wt,
  { REPO_ROOT: wt });
  await sh(`cp -R '${lab}/hidden/old-tests' old-tests`, wt);
  const old = await sh('node --test old-tests/*.test.js', wt);
  await sh('git clean -fdxq old-tests', wt);
  const pass = pick(hidden.out, /^ok \d+ - (.*)$/gm).length;
  const fails = pick(hidden.out, /^not ok \d+ - (.*)$/gm);
  const ready = check.code === 0 && old.code === 0 && pass > 0
    && fails.length === 0;

  // what it cost: list price, one number for each claude run
  const runs = readdirSync(run).filter((f) => /\d\.json$/.test(f))
    .flatMap((f) => {
      try { return [[f, JSON.parse(readFileSync(join(run, f)))]]; }
      catch { return []; }
    });
  const cost = runs.reduce((a, [, r]) => a + r.total_cost_usd, 0);
  const steps = existsSync(join(run, 'steps.log'))
    ? readFileSync(join(run, 'steps.log'), 'utf8') : '';
  const verdicts = pick(steps, /verdict \d: (\w+)/g);
  const log = join(run, 'loaded.log');
  const loaded = existsSync(log) ? readFileSync(log, 'utf8') : '';
  const row = { label, arm, id, rep, model: MODEL, off: OFF, ready,
    check: check.code === 0, old: old.code === 0, pass,
    all: pass + fails.length, opened: /ready:/.test(steps),
    said: runs.some(([f, r]) => f === 'build1.json'
      && r.subtype === 'success' && r.is_error === false),
    minutes: +minutes.toFixed(1),
    cost: +cost.toFixed(4), verdicts,
    loaded: /^loaded/m.test(loaded),
    skills: [...new Set(pick(loaded, /^skill (\S+) builder/gm))],
    fails };
  writeFileSync(join(run, 'hidden.txt'), hidden.out);
  await sh(`git add -A; git diff --cached plain > '${run}/final.diff'`,
    wt);
  appendFileSync(file, `${JSON.stringify(row)}\n`);
  console.log(id, rep, ready ? 'READY' : 'no   ',
    `${pass}/${row.all}`, `${row.minutes} min`,
    `$${row.cost.toFixed(2)}`, fails.join(' | '));
}

// a second call under the same label counts on: run 2, run 3
const file = join(lab, `${label}.jsonl`);
const had = existsSync(file) ? readFileSync(file, 'utf8') : '';
const queue = [];
for (let n = 1; n <= Number(times); n++) {
  for (const id of ids ? ids.split(',') : every) {
    const before = pick(had, new RegExp(`"id":"(${id})"`, 'g')).length;
    queue.push([id, before + n]);
  }
}
await Promise.all(Array.from({ length: Number(JOBS) }, async () => {
  while (queue.length) await one(...queue.shift());
}));
