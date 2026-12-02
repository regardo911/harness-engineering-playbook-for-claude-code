// node report.mjs plain harness: the scoreboard, as a Markdown table
// Changed from the book in 2 lines (said, a ready ticket): BOOK-FIXES.md
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const labels = process.argv.slice(2);
const load = (label) => readFileSync(
  join(import.meta.dirname, `${label}.jsonl`), 'utf8')
  .trim().split('\n').map((line) => JSON.parse(line));
const arms = labels.map((label) => [label, load(label)]);
const ids = [...new Set(arms.flatMap(([, r]) => r.map((x) => x.id)))]
  .sort();
const first = (rows, id) =>
  rows.find((r) => r.id === id && r.rep === 1);
const sum = (rows, key) => rows.reduce((a, r) => a + r[key], 0);

// how often a ticket was ready, in how many runs
function times(rows, id) {
  const mine = rows.filter((r) => r.id === id);
  return [mine.filter((r) => r.ready).length, mine.length];
}
// the range the true share probably lies in (Wilson, 95%)
function range(k, n) {
  const z = 1.96, p = k / n, d = 1 + z * z / n;
  const mid = (p + z * z / (2 * n)) / d;
  const half = z / d
    * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n));
  return [mid - half, mid + half].map((x) => Math.round(x * 100));
}
// the chance of a split this uneven if nothing had changed (McNemar)
function chance(a, b) {
  const n = a + b;
  let total = 0, c = 1;
  for (let i = 0; i <= Math.min(a, b); i++) {
    total += c;
    c = c * (n - i) / (i + 1);
  }
  return Math.min(1, 2 * total / 2 ** n);
}
function cell(rows, id) {
  const r = first(rows, id);
  if (!r) return '';
  const [k, n] = times(rows, id);
  const more = n > 1 ? `, ${k} of ${n}` : '';
  if (r.ready) return `ready${more}`;
  if (!r.check) return `check failed${more}`;
  return `${r.all - r.pass} of ${r.all} failed${more}`;
}

console.log(`| Ticket | ${labels.join(' | ')} |`);
console.log(`|---|${labels.map(() => '---|').join('')}`);
for (const id of ids) {
  const cells = arms.map(([, rows]) => cell(rows, id));
  console.log(`| GS-${id} | ${cells.join(' | ')} |`);
}
for (const [label, rows] of arms) {
  const n = rows.length;
  const one = rows.filter((r) => r.rep === 1);
  const ready = one.filter((r) => r.ready).length;
  const all = rows.filter((r) => r.ready).length;
  const [lo, hi] = range(ready, one.length);
  const said = rows.filter((r) => (r.arm === 'plain' ? (r.said ?? true) : r.opened));
  const right = said.filter((r) => r.ready).length;
  const three = ids.filter((id) => times(rows, id)[1] >= 3);
  const solid = three.filter((id) => times(rows, id)[0] >= 3);
  console.log(`\n${label}`);
  console.log(`  first run: ${ready} of ${one.length} ready `
    + `(${lo}% to ${hi}%)`);
  if (n > one.length) console.log(`  all runs: ${all} of ${n} ready`);
  if (three.length) {
    console.log(`  ready 3 times out of 3: ${solid.length} of `
      + `${three.length} tickets`);
  }
  console.log(`  said it was finished: ${said.length}, was: ${right}`);
  console.log(`  a run: ${(sum(rows, 'minutes') / n).toFixed(1)} min, `
    + `$${(sum(rows, 'cost') / n).toFixed(2)}. A ready ticket: `
    + (all ? `$${(sum(rows, 'cost') / all).toFixed(2)}` : 'none yet'));
}
if (arms.length === 2) {
  const [[, a], [, b]] = arms;
  const flips = (is) => {
    const up = ids.filter((id) => !is(a, id) && is(b, id)).length;
    const down = ids.filter((id) => is(a, id) && !is(b, id)).length;
    return `${up} up, ${down} down, p = ${chance(up, down).toFixed(3)}`;
  };
  const most = (r, id) => times(r, id)[0] * 2 > times(r, id)[1];
  console.log('\nflips');
  console.log(`  first run: ${flips((r, id) => first(r, id)?.ready)}`);
  console.log(`  most of its runs: ${flips(most)}`);
}
