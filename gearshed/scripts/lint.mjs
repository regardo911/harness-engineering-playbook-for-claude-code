// the linter: syntax plus the few rules a machine can check
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const files = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (/\.m?js$/.test(name)) files.push(path);
  }
};
for (const dir of ['src', 'test']) walk(dir);

const bans = [
  [/console\.log/, 'no console.log in src'],
  [/Date\.now\(\)|new Date\(\)/, 'use ctx.clock, not the system clock'],
  [/Math\.(round|floor|ceil)/, 'round money in src/money.js only'],
];
let bad = 0;
const fail = (where, why) => { bad++; console.error(`${where}: ${why}`); };
for (const file of files) {
  try { execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' }); }
  catch { fail(file, 'syntax error'); }
  readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
    if (/\s+$/.test(line)) fail(`${file}:${i + 1}`, 'trailing space');
    if (line.length > 100) fail(`${file}:${i + 1}`, 'line over 100');
    if (!file.startsWith('src') || file === 'src/money.js') return;
    for (const [re, why] of bans) if (re.test(line)) fail(`${file}:${i + 1}`, why);
  });
}
console.log(bad ? `lint: ${bad} problem(s)` : `lint: ${files.length} files ok`);
process.exit(bad ? 1 : 0);
