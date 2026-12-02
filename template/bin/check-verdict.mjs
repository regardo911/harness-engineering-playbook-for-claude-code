// Reads a review. A complaint counts if it quotes a line that exists.
// Prints those. Exit 0 approve, 1 send back, 2 not a whole review.
import { existsSync, readFileSync, readdirSync, statSync }
  from 'node:fs';
import { join } from 'node:path';
const read = (p) => readFileSync(p, 'utf8');
const flat = (s) => s.replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
  .toLowerCase();
const walk = (p) => (!statSync(p).isDirectory() ? [p]
  : readdirSync(p).flatMap((n) => walk(join(p, n))));

let review = null;
try { review = JSON.parse(read(process.argv[2])).structured_output; }
catch { /* no answer at all */ }
const lines = read('ticket.md').match(/^- /gm)?.length ?? 0;
const pages = readdirSync('docs/handbook').length;
if (!review || review.checks.length < lines + pages) process.exit(2);
const rules = ['ticket.md', 'CONTRIBUTING.md', 'docs', 'src']
  .filter(existsSync).flatMap(walk).map((p) => flat(read(p)));
// a quote counts if one sentence of it is in the rules, word for word
const real = (quote) => quote.split(/[.;:()"]+\s/).map(flat)
  .some((s) => s.length >= 25 && rules.some((r) => r.includes(s)));
const points = (review.send_back ?? []).filter((p) => real(p.quote));
for (const p of points) {
  console.log(`- The rule: "${p.quote.trim()}" (${p.file})`);
  console.log(`  Input: ${p.input}`);
  console.log(`  Happened: ${p.happened}`);
  console.log(`  Expected: ${p.expected}`);
}
process.exit(points.length ? 1 : 0);
