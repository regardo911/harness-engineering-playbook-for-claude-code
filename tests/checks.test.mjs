// check-plan.mjs and check-verdict.mjs: the scripts that close the plan and
// the review. both read the project they run in, so they run in a lab
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, readFileSync, readdirSync, writeFileSync }
  from 'node:fs';
import { join } from 'node:path';
import { lab, run, tmp } from './helpers.mjs';

const { dir, gearshed: g } = lab({ plain: false });
copyFileSync(join(dir, 'tickets/06.md'), join(g, 'ticket.md'));
const pages = readdirSync(join(g, 'docs/handbook'));
const out = tmp();

// just enough of JSON schema for the 2 schema files the harness has
function fits(s, v) {
  if (s.type === 'object') {
    return v !== null && typeof v === 'object' && !Array.isArray(v)
      && (s.required ?? []).every((k) => k in v)
      && Object.entries(s.properties ?? {})
        .every(([k, p]) => !(k in v) || fits(p, v[k]));
  }
  if (s.type === 'array') return Array.isArray(v) && v.every((x) => fits(s.items, x));
  return typeof v === s.type;
}
const schema = (name) => JSON.parse(readFileSync(join(g, name), 'utf8'));

function check(script, name, answer, shape) {
  assert.ok(fits(schema(shape), answer), `${name} does not fit ${shape}`);
  const file = join(out, `${name}.json`);
  writeFileSync(file, JSON.stringify({ structured_output: answer }));
  return run('node', [`bin/${script}`, file], { cwd: g });
}

test('check-plan.mjs passes a plan that quotes every page', () => {
  const first = (page) => readFileSync(join(g, 'docs/handbook', page), 'utf8')
    .split('\n').find((l) => l.trim() && !l.startsWith('#')).trim();
  const plan = {
    finish_lines: Array.from({ length: 5 }, (_, i) =>
      ({ line: `finish line ${i + 1}`, test: `t${i + 1}` })),
    handbook: pages.map((p) => ({ page: `docs/handbook/${p}`,
      quote: first(p), applies: false, test: '' })),
    skills: ['change-a-booking'],
    files: ['src/routes/items.js'],
  };
  const r = check('check-plan.mjs', 'good-plan', plan, 'plan.schema.json');
  assert.deepEqual([r.code, r.out], [0, '']);
});

test('check-plan.mjs refuses the Chapter 5 lazy plan, line for line', () => {
  const plan = {
    finish_lines: [{ line: 'A blocked item cannot be booked', test: 't1' }],
    handbook: [
      { page: 'docs/handbook/README.md',
        quote: 'How the shops work.', applies: false, test: '' },
      { page: 'docs/handbook/gear.md',
        quote: 'Every item has buffer days', applies: true, test: '' },
      { page: 'docs/handbook/money.md',
        quote: 'Managers may give refunds.', applies: true, test: 'm1' },
    ],
    skills: ['move-cash'],
    files: [],
  };
  const r = check('check-plan.mjs', 'lazy-plan', plan, 'plan.schema.json');
  assert.equal(r.code, 1);
  assert.equal(r.out, `- 5 finish lines, plan has 1
- there is no skill move-cash
- no row for docs/handbook/customers.md
- no test for "Every item has buffer days"
- not word for word in money.md: "Managers may give refunds."
- no row for docs/handbook/notices.md
- no row for docs/handbook/opening-days.md
- no row for docs/handbook/privacy.md
`);
});

// 5 finish lines + the handbook files is the fewest checks a review needs
const checks = (n) => Array.from({ length: n }, (_, i) =>
  ({ rule: `rule ${i + 1}`, command: 'node --test .review/', output: 'ok',
    ok: true }));
const point = (quote) => ({ file: 'docs/handbook/privacy.md', quote,
  input: 'a block with reason "broken by Mr. Ruiz", then removed',
  happened: 'the audit row holds the reason',
  expected: 'no reason in audit rows' });

test('check-verdict.mjs keeps a complaint that quotes a real line', () => {
  const real = 'They hold no free text that staff typed either, '
    + 'such as a reason or a note.';
  const r = check('check-verdict.mjs', 'real', {
    checks: checks(5 + pages.length), send_back: [point(real)] },
  'verdict.schema.json');
  assert.equal(r.code, 1);
  assert.ok(r.out.startsWith(`- The rule: "${real}" (docs/handbook/privacy.md)`));
  assert.match(r.out, /^ {2}Expected: no reason in audit rows$/m);
});

test('check-verdict.mjs drops a complaint whose quote is made up', () => {
  const r = check('check-verdict.mjs', 'made-up', {
    checks: checks(5 + pages.length),
    send_back: [point('Blocks must be signed off by two managers in writing.')] },
  'verdict.schema.json');
  assert.deepEqual([r.code, r.out], [0, '']);
});

test('check-verdict.mjs: too few checks is not a whole review', () => {
  const r = check('check-verdict.mjs', 'short', {
    checks: checks(3), send_back: [] }, 'verdict.schema.json');
  assert.equal(r.code, 2);
});
