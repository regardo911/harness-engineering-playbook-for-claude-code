// Which unpaid invoices get a reminder today, and which text.
const DAY = 86_400_000;
const days = (from, to) =>
  Math.round((Date.parse(to) - Date.parse(from)) / DAY);
const weekday = (day) => new Date(`${day}T00:00:00Z`).getUTCDay();

const STEPS = [
  { after: 7, text: 'friendly' },
  { after: 14, text: 'firm' },
];

export function remindersFor(invoices, today) {
  if ([0, 6].includes(weekday(today))) return [];
  const out = [];
  for (const inv of invoices) {
    if (inv.paid || inv.disputed) continue;
    const late = days(inv.due, today);
    const step = STEPS.filter((s) => late >= s.after).at(-1);
    if (!step || inv.sent.some((s) => s.text === step.text)) continue;
    const last = inv.sent.at(-1);
    if (last && days(last.day, today) < 5) continue;
    out.push({ id: inv.id, text: step.text });
  }
  return out;
}
