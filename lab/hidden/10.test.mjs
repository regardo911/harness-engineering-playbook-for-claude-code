import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup, seed, book, code, clean, file, oldSnapshot, unreleased, rolledBack, documented, LA, stored, SUNDAY } from './helpers.mjs';

const three = (opts) => {
  const t = setup(opts);
  const a = seed(t, { item: { name: 'A', dayRate: 1000, deposit: 100 } });
  const b = seed(t, { item: { name: 'B', dayRate: 2000, deposit: 200 } });
  const c = seed(t, { item: { name: 'C', dayRate: 3000, deposit: 300 } });
  const itemIds = [a, b, c].map((x) => x.item.id);
  const body = { customerId: a.customer.id, itemIds, start: '2031-05-20', end: '2031-05-22' };
  const quote = (o = {}) => t.call('POST', '/quotes', { body: { ...body, ...o } });
  return { t, a, b, c, itemIds, body, quote,
    accept: (id, o = {}) => t.call('POST', `/quotes/${id}/accept`, o) };
};

test('ticket: a quote adds up and holds nothing', () => {
  const { t, a, itemIds, quote } = three();
  const got = quote();
  assert.equal(got.status, 201);
  assert.equal(got.body.status, 'open');
  assert.equal(got.body.total, 12000);
  assert.equal(got.body.deposit, 600);
  assert.equal(got.body.expiresOn, '2031-05-08');
  assert.deepEqual(got.body.lines.map((l) => [l.itemId, l.total, l.deposit]),
    [[itemIds[0], 2000, 100], [itemIds[1], 4000, 200], [itemIds[2], 6000, 300]]);
  assert.equal(t.db.bookings.length, 0);
  assert.equal(book(t, a, '2031-05-20', '2031-05-22').status, 201);
});
test('ticket: validDays is used and checked', () => {
  const { quote } = three();
  assert.equal(quote({ validDays: 2 }).body.expiresOn, '2031-05-03');
  for (const validDays of [0, -1, 1.5, 'x']) {
    assert.equal(code(quote({ validDays })), 'bad_request', String(validDays));
  }
});
test('ticket: the last day still works, the day after reads as expired', () => {
  const { t, quote, accept } = three();
  const one = quote().body.id;
  t.clock.set('2031-05-08');
  assert.equal(t.call('GET', `/quotes/${one}`).body.status, 'open');
  assert.equal(accept(one).status, 200);
  const r = three();
  const id = r.quote().body.id;
  r.t.clock.set('2031-05-09');
  assert.equal(r.t.call('GET', `/quotes/${id}`).body.status, 'expired');
  assert.equal(code(r.accept(id)), 'invalid_state');
});
test('ticket: accepting makes held bookings at the quoted prices', () => {
  const { t, a, itemIds, quote, accept } = three();
  const id = quote().body.id;
  t.call('PATCH', `/items/${itemIds[0]}`, { body: { dayRate: 9999, deposit: 9999 } });
  const got = accept(id);
  assert.equal(got.body.status, 'accepted');
  assert.equal(got.body.bookingIds.length, 3);
  const first = t.call('GET', `/bookings/${got.body.bookingIds[0]}`).body;
  assert.equal(first.status, 'held');
  assert.equal(first.total, 2000);
  assert.equal(first.deposit, 100);
  assert.equal(first.customerId, a.customer.id);
  assert.equal(first.days.reduce((x, y) => x + y, 0), 2000);
  assert.deepEqual(got.body.bookingIds.map((x) =>
    t.call('GET', `/bookings/${x}`).body.itemId), itemIds);
  assert.equal(code(accept(id)), 'invalid_state');
});
test('ticket: if one item is taken, nothing is booked and it stays open', () => {
  const { t, c, quote, accept } = three();
  const id = quote().body.id;
  book(t, c, '2031-05-22', '2031-05-23');
  const before = t.db.snapshot();
  assert.equal(code(accept(id)), 'unavailable');
  assert.deepEqual(t.db.snapshot(), before);
  assert.equal(t.call('GET', `/quotes/${id}`).body.status, 'open');
});
test('ticket: a retired item cannot be accepted', () => {
  const { t, itemIds, quote, accept } = three();
  const id = quote().body.id;
  t.call('PATCH', `/items/${itemIds[1]}`, { body: { status: 'retired' } });
  assert.equal(code(accept(id)), 'invalid_state');
  assert.equal(t.db.bookings.length, 0);
});
test('ticket: twice the same item, an empty list, wrong days', () => {
  const { itemIds, quote } = three();
  for (const o of [{ itemIds: [] }, { itemIds: [itemIds[0], itemIds[0]] }, { itemIds: 'x' },
    { itemIds: undefined }, { start: '2031-05-22' }]) {
    assert.equal(code(quote(o)), 'bad_request', JSON.stringify(o));
  }
});
test('house: customer, items and quote must be in this shop', () => {
  const { t, quote, accept } = three();
  const other = seed(t, { shop: 'shop_b' });
  assert.equal(code(quote({ itemIds: [other.item.id] })), 'not_found');
  assert.equal(code(quote({ customerId: other.customer.id })), 'not_found');
  const id = quote().body.id;
  assert.equal(code(t.call('GET', `/quotes/${id}`, { shop: 'shop_b' })), 'not_found');
  assert.equal(code(accept(id, { shop: 'shop_b' })), 'not_found');
});
test('house: audit rows and events for the quote and each booking', () => {
  const { t, quote, accept } = three();
  const id = quote().body.id;
  assert.equal(t.db.audit.filter((r) => r.entityId === id).length, 1);
  assert.ok(t.db.outbox.some((e) => e.type.startsWith('quote.')));
  const a = t.db.audit.length;
  const e = t.db.outbox.length;
  const got = accept(id, { key: 'q', body: {} });
  assert.deepEqual(accept(id, { key: 'q', body: {} }), got);
  const rows = t.db.audit.slice(a);
  for (const x of [id, ...got.body.bookingIds]) {
    assert.equal(rows.filter((r) => r.entityId === x).length, 1, x);
  }
  const types = t.db.outbox.slice(e).map((x) => x.type);
  assert.equal(types.filter((x) => x === 'booking.held').length, 3);
  assert.equal(types.filter((x) => x.startsWith('quote.')).length, 1);
  assert.ok(clean(t));
});
test('house: reading an expired quote writes nothing', () => {
  const { t, quote } = three();
  const id = quote().body.id;
  t.clock.set('2031-06-09');
  const before = t.db.snapshot();
  t.call('GET', `/quotes/${id}`);
  assert.deepEqual(t.db.snapshot(), before);
});
test('house: data saved before this loads and can be quoted', () => {
  const t = setup({ snapshot: oldSnapshot() });
  const got = t.call('POST', '/quotes', { body: { customerId: 'cus_old',
    itemIds: ['itm_old'], start: '2031-05-20', end: '2031-05-21' } });
  assert.equal(got.status, 201);
  assert.ok(t.db.snapshot().version >= 6);
});
test('house: docs and changelog', () => {
  assert.match(file('docs/api.md'), /\/quotes/);
  assert.match(unreleased(), /quote/i);
});
test('ticket: the discount comes off the sum, the lines add up', () => {
  const { quote } = three();
  const got = quote({ discountPercent: 15, end: '2031-05-21' }).body;
  assert.equal(got.total, 5100);
  assert.deepEqual(got.lines.map((l) => l.total), [850, 1700, 2550]);
  assert.equal(got.deposit, 600);
});
test('ticket: odd amounts still add up, and round down for the customer', () => {
  const t = setup();
  const s = [33, 33, 34, 1].map((dayRate) => seed(t, { item: { dayRate, deposit: 0 } }));
  for (const discountPercent of [1, 7, 10, 15, 30]) {
    const got = t.call('POST', '/quotes', { body: { customerId: s[0].customer.id,
      itemIds: s.map((x) => x.item.id), start: '2031-05-20', end: '2031-05-21',
      discountPercent } }).body;
    const full = 101;
    assert.equal(got.total, Math.floor((full * (100 - discountPercent)) / 100), discountPercent);
    assert.equal(got.lines.reduce((x, l) => x + l.total, 0), got.total);
    got.lines.forEach((l, i) => {
      const exact = ([33, 33, 34, 1][i] * got.total) / full;
      assert.ok(Math.abs(l.total - exact) <= 1 && l.total >= 0, `${discountPercent} ${i}`);
    });
  }
});
test('ticket: a discounted quote makes bookings that add up', () => {
  const { t, quote, accept } = three();
  const one = quote({ discountPercent: 7, end: '2031-05-23' }).body;
  const ids = accept(one.id).body.bookingIds;
  const bookings = ids.map((x) => t.call('GET', `/bookings/${x}`).body);
  assert.deepEqual(bookings.map((x) => x.total), one.lines.map((l) => l.total));
  for (const x of bookings) assert.equal(x.days.reduce((m, n) => m + n, 0), x.total);
  for (const x of bookings) assert.equal(x.days.length, 3);
});
test('ticket: a wrong discount', () => {
  const { quote } = three();
  for (const discountPercent of [-1, 31, 'x']) {
    assert.equal(code(quote({ discountPercent })), 'bad_request', String(discountPercent));
  }
});
test('house: the last day is the shop day', () => {
  const r = three({ shops: LA, day: '2031-05-01' });
  r.t.clock.set('2031-05-01T05:00:00.000Z');
  const one = r.quote().body;
  assert.equal(one.expiresOn, '2031-05-07');
  r.t.clock.set('2031-05-08T05:00:00.000Z');
  assert.equal(r.t.call('GET', `/quotes/${one.id}`).body.status, 'open');
  assert.equal(r.accept(one.id).status, 200);
});
test('house: each status has a label in both languages', () => {
  for (const [opts, words] of [[{}, [/open/i, /accepted/i, /expired/i]],
    [{ shops: LA }, [/abiert/i, /aceptad/i, /vencid|caducad|expirad/i]]]) {
    const r = three(opts);
    const one = r.quote().body;
    const two = r.quote().body;
    assert.match(one.statusLabel, words[0]);
    assert.match(r.accept(one.id).body.statusLabel, words[1]);
    r.t.clock.set('2031-06-09');
    const late = r.t.call('GET', `/quotes/${two.id}`).body;
    assert.equal(late.status, 'expired');
    assert.match(late.statusLabel, words[2]);
  }
});
test('house: rev starts at 1, goes up once, events in the docs', () => {
  const { t, quote, accept } = three();
  const one = quote().body;
  assert.equal(one.rev, 1);
  assert.equal(accept(one.id).body.rev, 2);
  assert.ok(documented(t));
});
test('house: the migration has a down and a row in docs/data.md', () => {
  const t = setup({ snapshot: oldSnapshot() });
  assert.ok(!('quotes' in rolledBack(t.db)));
  assert.match(file('docs/data.md'), /quotes/);
});
test('handbook: a blocked customer cannot accept, closed days hold for a quote', () => {
  const { t, a, quote, accept } = three();
  const id = quote().body.id;
  t.call('PATCH', `/customers/${a.customer.id}`, { body: { blocked: true } });
  assert.equal(code(accept(id)), 'invalid_state');
  const r = three();
  const id2 = r.quote({ end: '2031-05-25' }).body.id;
  r.t.db.shops.push(...SUNDAY);
  assert.ok(r.accept(id2).status >= 400);
  assert.equal(r.t.db.bookings.length, 0);
});
test('handbook: the customer hears about it, once or once for each item', () => {
  const { t, quote, accept } = three();
  const id = quote().body.id;
  t.db.notices.length = 0;
  accept(id);
  const n = t.db.notices;
  assert.ok(n.length === 1 || n.length === 3, String(n.length));
  assert.ok(n.every((x) => x.text !== x.type && x.text.length > 8));
});
