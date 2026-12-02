// The plan leaves its step only if this exits 0.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
const [planFile] = process.argv.slice(2);
const read = (p) => readFileSync(p, 'utf8');
const flat = (s) => s.replace(/[\s*`]+/g, ' ').trim().toLowerCase();
const wrong = [];
let plan = null;
try { plan = JSON.parse(read(planFile)).structured_output; } catch {}
if (!plan) wrong.push('there is no plan');
else {
  const lines = read('ticket.md').match(/^- /gm)?.length ?? 0;
  const got = plan.finish_lines.length;
  if (got < lines) wrong.push(`${lines} finish lines, plan has ${got}`);
  for (const skill of plan.skills) {
    const ok = existsSync(`.claude/skills/${skill}/SKILL.md`);
    if (!ok) wrong.push(`there is no skill ${skill}`);
  }
  for (const page of readdirSync('docs/handbook')) {
    const rows = plan.handbook.filter((r) => r.page.endsWith(page));
    if (!rows.length) wrong.push(`no row for docs/handbook/${page}`);
    const text = flat(read(`docs/handbook/${page}`));
    for (const r of rows) {
      const start = r.quote.slice(0, 60);
      if (!text.includes(flat(r.quote))) {
        wrong.push(`not word for word in ${page}: "${start}"`);
      }
      if (r.applies && !r.test.trim()) {
        wrong.push(`no test for "${start}"`);
      }
    }
  }
}
for (const w of wrong) console.log(`- ${w}`);
process.exit(wrong.length ? 1 : 0);
