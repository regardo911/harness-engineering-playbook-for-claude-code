// shared by the tests: temp folders, a home of their own, stand-ins first on PATH
import { spawnSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const repo = join(import.meta.dirname, '..');
export const fakeBin = join(import.meta.dirname, 'fake-bin');

const made = [];
process.on('exit', () => {
  for (const d of made) rmSync(d, { recursive: true, force: true });
});

// realpath, so paths match what `pwd -P` gives the scripts on macOS
export function tmp() {
  const d = realpathSync(mkdtempSync(join(tmpdir(), 'hep-')));
  made.push(d);
  return d;
}

// nothing here may touch the real ~. master on purpose: setup.sh must
// leave main tracking origin/main on a git whose default is master
const home = tmp();
writeFileSync(join(home, '.gitconfig'), '[user]\n\tname = test\n'
  + '\temail = test@example.com\n[init]\n\tdefaultBranch = master\n');

export const env = { ...process.env, HOME: home,
  PATH: `${fakeBin}:${process.env.PATH}` };
// NODE_TEST_CONTEXT would turn the lab's own `node --test` runs into children
// of this runner, and they would stop printing their results
for (const k of Object.keys(env)) {
  if (/^(CLAUDE|AI_AGENT|HARNESS_|GIT_|PLAIN_ONLY|FAKE_|NODE_TEST)/.test(k)) {
    delete env[k];
  }
}

export function run(cmd, args = [], opts = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', cwd: opts.cwd,
    input: opts.input, env: { ...env, ...opts.env } });
  return { code: r.status, out: r.stdout, err: r.stderr };
}

// a lab as Chapter 3 builds it, plain or with the finished harness on main
export function lab({ plain = true } = {}) {
  const dir = join(tmp(), 'harness-lab');
  const r = run('bash', [join(repo, 'lab/setup.sh'), dir],
    { env: plain ? { PLAIN_ONLY: '1' } : {} });
  if (r.code !== 0) throw new Error(`setup.sh failed: ${r.out}${r.err}`);
  return { dir, gearshed: join(dir, 'gearshed'), out: r.out };
}
