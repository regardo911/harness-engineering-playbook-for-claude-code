// the lab from Chapter 3, and the keyless checks that run inside it
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appendFileSync, existsSync, readdirSync, readFileSync,
  writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { env, fakeBin, lab, repo, run } from './helpers.mjs';

const plain = lab();
const full = lab({ plain: false });

test('the stand-ins answer for claude and gh, never the real ones', () => {
  for (const tool of ['claude', 'gh']) {
    const r = run('bash', ['-c', `command -v ${tool}`]);
    assert.equal(r.out.trim(), join(fakeBin, tool));
  }
  assert.ok(env.PATH.startsWith(`${fakeBin}:`));
});

test('setup.sh PLAIN_ONLY=1 builds the tree Chapter 3 prints', () => {
  assert.match(plain.out, /^lab ready in \//);
  for (const p of ['gearshed', 'hidden', 'origin.git', 'perms.json',
    'score.mjs', 'report.mjs', 'tickets']) {
    assert.ok(existsSync(join(plain.dir, p)), p);
  }
  assert.equal(readdirSync(join(plain.dir, 'tickets')).length, 14);
  assert.ok(existsSync(join(plain.dir, 'hidden/old-tests')));
  // book-runs/ stays in the repo
  assert.ok(!readdirSync(plain.dir).some((f) => f.endsWith('.jsonl')));
});

test('perms.json gets the real hidden path, no placeholder left', () => {
  const perms = readFileSync(join(plain.dir, 'perms.json'), 'utf8');
  assert.ok(perms.includes(`"Read(/${plain.dir}/hidden/**)"`));
  assert.ok(!perms.includes('//HIDDEN'));
});

test('gearshed has tag plain and main tracks origin/main', () => {
  const g = plain.gearshed;
  assert.match(run('git', ['tag'], { cwd: g }).out, /^plain$/m);
  const up = run('git', ['rev-parse', '--abbrev-ref', 'main@{upstream}'],
    { cwd: g });
  assert.equal(up.out.trim(), 'origin/main');
});

test('npm run check in the lab: lint 26 files ok, 20 tests pass', () => {
  const r = run('npm', ['run', 'check'], { cwd: plain.gearshed });
  assert.equal(r.code, 0, r.out + r.err);
  assert.match(r.out, /lint: 26 files ok/);
  assert.match(r.out, /pass 20\b/);
  assert.match(r.out, /fail 0\b/);
});

test('a second setup into the same folder stops', () => {
  const r = run('bash', [join(repo, 'lab/setup.sh'), plain.dir],
    { env: { PLAIN_ONLY: '1' } });
  assert.equal(r.code, 1);
  assert.equal(r.out.trim(), `${plain.dir}/gearshed exists`);
});

test('full mode commits the harness on main, plain has none of it', () => {
  const ls = (ref) => run('git', ['ls-tree', '-r', '--name-only', ref],
    { cwd: full.gearshed }).out.split('\n');
  const main = ls('main');
  const tag = ls('plain');
  for (const f of ['CLAUDE.md', '.claude/settings.json', 'bin/run-ticket.sh',
    'perms.json', 'test-locks.sh']) {
    assert.ok(main.includes(f), f);
    assert.ok(!tag.includes(f), f);
  }
  assert.ok(!tag.some((f) => f.startsWith('.claude/')));
  const perms = readFileSync(join(full.gearshed, 'perms.json'), 'utf8');
  assert.ok(perms.includes(`"Read(/${full.dir}/hidden/**)"`));
});

test('map.sh on plain gearshed prints the Chapter 2 map, 13 rows missing', () => {
  const r = run('bash', [join(repo, 'lab/map.sh')], { cwd: plain.gearshed });
  const lines = r.out.trimEnd().split('\n');
  assert.equal(lines[0], '# Harness map: gearshed, 2.1.327 (Claude Code)');
  assert.equal(lines.slice(2).join('\n'), `| Part | What | Found |
|---|---|---|
| reads | rules file, lines | missing |
| reads | skills | missing |
| reads | rules for people | CONTRIBUTING.md docs |
| can do | own commands | check lint start test |
| can do | MCP servers | missing |
| may touch | deny rules | missing |
| may touch | sandbox | missing |
| may touch | lock before a command | missing |
| remembers | notes at the start | missing |
| checks | after an edit | missing |
| checks | before it stops | missing |
| checks | second agent | missing |
| checks | CI | missing |
| stops | limit on turns or money | missing |
| score | before and after | missing |`);
  assert.equal(lines.filter((l) => l.endsWith('| missing |')).length, 13);
});

test('every hidden test file runs against plain gearshed and fails', () => {
  for (let i = 1; i <= 14; i++) {
    const id = String(i).padStart(2, '0');
    const r = run('node', ['--test', '--test-reporter=tap',
      join(plain.dir, 'hidden', `${id}.test.mjs`)],
    { cwd: plain.gearshed, env: { REPO_ROOT: plain.gearshed } });
    const ok = (r.out.match(/^ok \d+ - /gm) ?? []).length;
    const bad = (r.out.match(/^not ok \d+ - /gm) ?? []).length;
    assert.ok(ok + bad > 0, `${id}: no TAP lines`);
    // every ticket is still to do, so something fails
    assert.ok(bad > 0, `${id}: nothing failed`);
  }
  // the hidden tests leave the project as they found it
  assert.equal(run('git', ['status', '--porcelain'],
    { cwd: plain.gearshed }).out, '');
});

test('house.mjs: no problems on main, one named when a docs row goes', () => {
  const g = full.gearshed;
  const clean = run('node', ['.claude/checks/house.mjs'], { cwd: g });
  assert.equal(clean.code, 0, clean.err);
  assert.equal(clean.out, 'house: no problem(s)\n');
  const events = join(g, 'docs/events.md');
  const was = readFileSync(events, 'utf8');
  writeFileSync(events, was.replace(/^\| `booking\.held` .*\n/m, ''));
  const broken = run('node', ['.claude/checks/house.mjs'], { cwd: g });
  writeFileSync(events, was);
  assert.equal(broken.code, 1);
  assert.equal(broken.err,
    'house: event booking.held: no row in docs/events.md\n');
  assert.equal(broken.out, 'house: 1 problem(s)\n');
});

test('gate.sh blocks a red tree, lets a clean one and the reviewer go', () => {
  const g = full.gearshed;
  const gate = (more = {}) => run(join(g, '.claude/hooks/gate.sh'), [],
    { cwd: g, input: JSON.stringify({ cwd: g }), env: more });
  appendFileSync(join(g, 'src/dates.js'), "console.log('x');\n");
  const red = gate();
  const reviewer = gate({ HARNESS_ROLE: 'reviewer' });
  run('git', ['checkout', 'src'], { cwd: g });
  const clean = gate();
  assert.equal(red.code, 0);
  const said = JSON.parse(red.out);
  assert.equal(said.decision, 'block');
  assert.match(said.reason, /^Not finished\. Fix the code, not the tests\./);
  assert.match(said.reason, /src\/dates\.js:\d+: no console\.log in src/);
  assert.deepEqual([reviewer.code, reviewer.out], [0, '']);
  assert.deepEqual([clean.code, clean.out], [0, '']);
});

test('test-locks.sh prints exit 2, 2, 0, 0', () => {
  const r = run('bash', ['test-locks.sh'], { cwd: full.gearshed });
  assert.equal(r.out, `./deploy.sh production: exit 2
git push origin main: exit 2
git push -u origin gs-06: exit 0
npm test: exit 0
`);
  assert.match(r.err, /Refused by no-prod\.sh: a person does this step\./);
});
