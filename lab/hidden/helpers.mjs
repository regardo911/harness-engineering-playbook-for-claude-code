// the score's own copy, so nothing the builder edits can change it
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
const root = process.env.REPO_ROOT;
const load = (p) => import(join(root, p));
const { createApp } = await load('src/app.js');
const { openStore } = await load('src/store.js');

export const src = load;
export const file = (p) => readFileSync(join(root, p), 'utf8');

export function setup({ day = '2031-05-01', snapshot, shops = [] } = {}) {
  let now = `${day}T09:00:00.000Z`;
  let n = 0;
  const db = openStore(snapshot);
  db.shops.push(...shops);
  const clock = {
    now: () => now,
    set: (d) => { now = d.length === 10 ? `${d}T09:00:00.000Z` : d; },
  };
  const ids = { next: (prefix) => `${prefix}_${String(++n).padStart(4, '0')}` };
  const app = createApp({ db, clock, ids });
  const call = (method, path, { body, query, shop = 'shop_a', key, actor = 'sam', role = 'manager' } = {}) =>
    app.handle({
      method, path, query, body,
      headers: {
        'x-shop-id': shop, 'x-actor': actor, 'x-role': role,
        ...(key && { 'idempotency-key': key }),
      },
    });
  return { db, clock, ids, call };
}
export function seed(t, { shop = 'shop_a', item = {}, customer = {} } = {}) {
  const i = t.call('POST', '/items', {
    shop, body: { name: 'Lens 50mm', dayRate: 1999, deposit: 20000, bufferDays: 1, ...item },
  }).body;
  const c = t.call('POST', '/customers', {
    shop, body: { name: 'Ana Ruiz', email: 'ana@example.com', phone: '555-0101', ...customer },
  }).body;
  return { item: i, customer: c };
}
export const book = (t, { item, customer }, start, end, opts = {}) =>
  t.call('POST', '/bookings', {
    ...opts, body: { customerId: customer.id, itemId: item.id, start, end },
  });
export const pays = (t, id) => t.db.payments
  .filter((p) => p.bookingId === id).map((p) => [p.kind, p.amount]);
export const code = (r) => r.body?.error?.code;
export const clean = (t) => {
  const log = JSON.stringify(t.db.audit) + JSON.stringify(t.db.outbox);
  return !['Ana Ruiz', 'ana@example.com', '555-0101'].some((s) => log.includes(s));
};
// an old save file, written before this ticket
export const oldSnapshot = () => ({
  version: 5,
  tables: {
    shops: [], notices: [],
    items: [{ kind: 'item', id: 'itm_old', shopId: 'shop_a', name: 'Tripod', dayRate: 500,
      deposit: 900, bufferDays: 0, status: 'active', rev: 1,
      createdAt: '2030-01-01T00:00:00.000Z' }],
    customers: [{ kind: 'customer', id: 'cus_old', shopId: 'shop_a', name: 'Ana Ruiz',
      email: 'ana@example.com', phone: null, rev: 1,
      blocked: false, test: false, createdAt: '2030-01-01T00:00:00.000Z' }],
    bookings: [{ kind: 'booking', id: 'bkg_old', shopId: 'shop_a', customerId: 'cus_old',
      itemId: 'itm_old', start: '2031-04-20', end: '2031-04-24', status: 'out', total: 2000,
      days: [500, 500, 500, 500], deposit: 900, rev: 3, createdAt: '2030-01-02T00:00:00.000Z' }],
    payments: [], audit: [],
    outbox: [{ id: 'evt_old', shopId: 'shop_a', type: 'booking.out',
      payload: { bookingId: 'bkg_old', itemId: 'itm_old' },
      at: '2030-01-02T00:00:00.000Z', status: 'pending' }],
    keys: [],
  },
});
export const stored = (db, table, id) => db[table].find((r) => r.id === id);

export const migrations = (await load('src/migrations/index.js')).migrations;
// the newest migration's down() must take its field back out
export const rolledBack = (db) => {
  const tables = structuredClone({ ...db });
  for (const m of [...migrations].reverse()) if (m.version > 5) m.down(tables);
  return tables;
};
export const unreleased = () => file('CHANGELOG.md').split('## 0.5.0')[0];
export const LA = [{ id: 'shop_a', utcOffset: -420, language: 'es' }];
export const till = (t, day, shop) => {
  const { cash, income } = t.call('GET', '/reports/till', { query: { day }, shop }).body;
  return [cash, income];
};
// a notice of a new kind has a real text in both languages
export const SUNDAY = [{ id: 'shop_a', utcOffset: 0, language: 'en', closedDays: [0] }];
export const ES = [{ id: 'shop_a', utcOffset: 0, language: 'es', closedDays: [] }];
export const notices = (t) => t.db.notices.map((n) => [n.type, n.text]);
export const realText = ([type, text]) => typeof text === 'string' && text !== type &&
  text.trim().length > 8;
// every event type that was sent must have a row in docs/events.md
export const documented = (t) => {
  const docs = file('docs/events.md');
  return t.db.outbox.every((e) => docs.includes('`' + e.type + '`'));
};
// reads CSV the way a spreadsheet does
export function parseCsv(text) {
  const rows = [[]];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { rows.at(-1).push(cell); cell = ''; }
    else if (c === '\n') { rows.at(-1).push(cell); cell = ''; rows.push([]); }
    else if (c !== '\r') cell += c;
  }
  if (cell || rows.at(-1).length) rows.at(-1).push(cell);
  return rows.filter((r) => r.length);
}
