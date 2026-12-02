// House rules a script can check. One line per problem, exit 1.
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const read = (p) => readFileSync(p, 'utf8');
const git = (...args) => {
  try { return execFileSync('git', args, { encoding: 'utf8' }); }
  catch { return ''; }
};
const files = (dir) => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? files(p) : [p];
});
const all = files('src').map(read).join('\n');
const found = (re) =>
  [...new Set([...all.matchAll(re)].map((m) => m[1]))];
const problems = [];
const need = (ok, text) => { if (!ok) problems.push(text); };
const both = (word) =>
  new RegExp(`\\b${word}: \\{[^}]*en:[^}]*es:`, 's');

// every event has a row in the docs
const events = read('docs/events.md');
for (const type of found(/emit\(\s*ctx,\s*'([a-z_.]+)'/g)) {
  need(events.includes(`\`${type}\``),
    `event ${type}: no row in docs/events.md`);
}
for (const to of found(/move\(\s*ctx,\s*\w+,\s*[^)]*?'(\w+)'\s*\)/g)) {
  need(events.includes(`\`booking.${to}\``),
    `event booking.${to}: no row in docs/events.md`);
}
// every payment kind is in the till
const till = read('src/till.js');
for (const kind of found(/pay\(\s*ctx,\s*\w+,\s*'(\w+)'/g)) {
  need(new RegExp(`\\b${kind}: \\{`).test(till),
    `payment ${kind}: not in KINDS in src/till.js`);
}
// every notice and every status has a text in both languages
const notices = read('src/notices.js');
for (const type of found(/notify\(\s*ctx,\s*\w+,\s*'(\w+)'/g)) {
  need(both(type).test(notices),
    `notice ${type}: no English and Spanish text in src/notices.js`);
}
const labels = read('src/labels.js');
for (const status of found(/\bstatus(?::| =| \?\?=)\s*'(\w+)'/g)) {
  if (['pending', 'sent', 'dead'].includes(status)) continue;
  need(both(status).test(labels),
    `status ${status}: no label in both languages in src/labels.js`);
}
// every route is in the docs
for (const path of found(/path: '([^']+)'/g)) {
  need(read('docs/api.md').includes(`\`${path}\``),
    `route ${path}: not in docs/api.md`);
}
// a new migration has a down and a docs row, an old one stays as it is
const base = git('merge-base', 'HEAD', 'origin/main').trim() || 'HEAD';
const changed = git('diff', '--name-status', base).split('\n').concat(
  git('ls-files', '--others', '--exclude-standard').split('\n')
    .map((f) => `A\t${f}`));
for (const line of changed) {
  const [kind, path = ''] = line.split('\t');
  if (!/^src\/migrations\/\d+/.test(path)) continue;
  if (kind !== 'A') {
    problems.push(`${path}: a shipped migration was edited`);
    continue;
  }
  need(/export function down/.test(read(path)), `${path}: no down`);
  const number = path.match(/(\d{3})_/)[1];
  need(read('docs/data.md').includes(`| ${number} |`),
    `migration ${number}: no row in docs/data.md`);
}
// code comes with a test and a line in the changelog
const touched = (re) =>
  changed.some((line) => re.test(line.split('\t')[1] ?? ''));
if (touched(/^src\//)) {
  need(touched(/^test\//), 'src changed and no test did');
  need(touched(/^CHANGELOG/), 'src changed and CHANGELOG.md did not');
}
for (const p of problems) console.error(`house: ${p}`);
console.log(`house: ${problems.length || 'no'} problem(s)`);
process.exit(problems.length ? 1 : 0);
