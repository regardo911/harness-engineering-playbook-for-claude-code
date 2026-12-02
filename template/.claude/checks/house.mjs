// House rules a script can check. One line per problem, exit 1.
import { execFileSync } from 'node:child_process';

const git = (...args) => {
  try { return execFileSync('git', args, { encoding: 'utf8' }); }
  catch { return ''; }
};
const base = git('merge-base', 'HEAD', 'origin/main').trim() || 'HEAD';
const changed = git('diff', '--name-only', base).split('\n').concat(
  git('ls-files', '--others', '--exclude-standard').split('\n'));
const touched = (re) => changed.some((path) => re.test(path));
const problems = [];
const need = (ok, text) => { if (!ok) problems.push(text); };

if (touched(/^src\//)) {
  need(touched(/^test\//), 'src changed and no test did');
}
// one block for each rule that failed twice in the failure log

for (const p of problems) console.error(`house: ${p}`);
console.log(`house: ${problems.length || 'no'} problem(s)`);
process.exit(problems.length ? 1 : 0);
