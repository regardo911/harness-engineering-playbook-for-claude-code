import { createApp } from '../src/app.js';
import { openStore } from '../src/store.js';

// a fresh app with a clock and ids the test controls
export function setup({ day = '2031-05-01', snapshot, shops = [] } = {}) {
  let now = `${day}T09:00:00.000Z`;
  let n = 0;
  const db = openStore(snapshot);
  db.shops.push(...shops);
  const clock = { now: () => now, set: (d) => { now = d.length > 10 ? d : `${d}T09:00:00.000Z`; } };
  const ids = { next: (prefix) => `${prefix}_${String(++n).padStart(4, '0')}` };
  const app = createApp({ db, clock, ids });
  const call = (method, path, { body, query, shop = 'shop_a', key, actor = 'sam', role } = {}) =>
    app.handle({
      method, path, query, body,
      headers: {
        'x-shop-id': shop, 'x-actor': actor,
        ...(role && { 'x-role': role }), ...(key && { 'idempotency-key': key }),
      },
    });
  return { db, clock, call };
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
