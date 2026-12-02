import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup, seed, book, pays, code, clean, file, unreleased, till, documented, LA, ES, notices, realText } from './helpers.mjs';

const two = (b = {}, steps = ['confirm']) => {
  const t = setup();
  const s = seed(t, { item: { name: 'Old' } });
  const n = seed(t, { item: { name: 'New', dayRate: 2500, deposit: 25000, ...b } });
  const id = book(t, s, '2031-05-10', '2031-05-12').body.id;
  if (steps.includes('checkout')) t.clock.set('2031-05-10');
  for (const step of steps) t.call('POST', `/bookings/${id}/${step}`);
  t.db.payments.length = 0;
  return { t, s, n, id, swap: (o = {}) => t.call('POST', `/bookings/${id}/swap`,
    { body: { itemId: n.item.id }, ...o }) };
};

test('ticket: a dearer item charges the difference', () => {
  const { t, n, id, swap } = two();
  const got = swap();
  assert.equal(got.status, 200);
  assert.equal(got.body.itemId, n.item.id);
  assert.equal(got.body.total, 5000);
  assert.deepEqual(got.body.days, [2500, 2500]);
  assert.equal(got.body.deposit, 25000);
  assert.deepEqual(pays(t, id).sort(), [['charge', 1002], ['deposit', 5000]]);
});
test('ticket: a cheaper item pays the difference back', () => {
  const { t, id, swap } = two({ dayRate: 1000, deposit: 5000 });
  swap();
  assert.deepEqual(pays(t, id).sort(), [['deposit_back', 15000], ['refund', 1998]]);
});
test('ticket: a held booking moves no money', () => {
  const { t, id, swap } = two({}, []);
  assert.equal(swap().body.status, 'held');
  assert.deepEqual(pays(t, id), []);
});
test('ticket: the return gives back the new deposit', () => {
  const { t, id, swap } = two({ deposit: 5000 });
  swap();
  t.clock.set('2031-05-10');
  t.call('POST', `/bookings/${id}/checkout`);
  t.call('POST', `/bookings/${id}/return`);
  assert.deepEqual(pays(t, id).at(-1), ['deposit_back', 5000]);
});
test('ticket: the old item is free, the new one is taken', () => {
  const { t, s, n, swap } = two();
  swap();
  assert.equal(book(t, s, '2031-05-10', '2031-05-12').status, 201);
  assert.equal(code(book(t, n, '2031-05-10', '2031-05-12')), 'unavailable');
});
test('ticket: a busy or retired item is refused and nothing changes', () => {
  const { t, n, swap } = two();
  book(t, n, '2031-05-12', '2031-05-13');
  const before = t.db.snapshot();
  assert.equal(code(swap()), 'unavailable');
  assert.deepEqual(t.db.snapshot(), before);
  const r = two();
  r.t.call('PATCH', `/items/${r.n.item.id}`, { body: { status: 'retired' } });
  assert.equal(code(r.swap()), 'invalid_state');
});
test('ticket: the same item, and a booking that is out', () => {
  const { s, swap } = two();
  assert.equal(code(swap({ body: { itemId: s.item.id } })), 'bad_request');
  assert.equal(code(two({}, ['confirm', 'checkout']).swap()), 'invalid_state');
});
test('house: both records must be in this shop', () => {
  const { t, swap } = two();
  const other = seed(t, { shop: 'shop_b' });
  assert.equal(code(swap({ body: { itemId: other.item.id } })), 'not_found');
  assert.equal(code(swap({ shop: 'shop_b' })), 'not_found');
  assert.equal(code(swap({ body: {} })) === 'not_found' ||
    code(swap({ body: {} })) === 'bad_request', true);
});
test('house: one audit row per record, one event, key honoured', () => {
  const { t, s, n, id, swap } = two();
  const a = t.db.audit.length;
  const e = t.db.outbox.length;
  const one = swap({ key: 's' });
  assert.deepEqual(swap({ key: 's' }), one);
  const rows = t.db.audit.slice(a);
  const mine = rows.filter((r) => r.entityId === id);
  assert.equal(mine.length, 1);
  assert.equal(mine[0].before.itemId, s.item.id);
  assert.equal(mine[0].after.itemId, n.item.id);
  assert.equal(mine[0].after.total, 5000);
  assert.equal(rows.filter((r) => r.entity === 'payment').length, 2);
  const types = t.db.outbox.slice(e).map((x) => x.type);
  assert.equal(types.length, 1);
  assert.match(types[0], /^booking\./);
  assert.ok(clean(t));
});
test('house: docs and changelog', () => {
  assert.match(file('docs/api.md'), /\/swap/);
  assert.match(unreleased(), /swap/i);
});
test('house: a swap that refunds needs a manager, a dearer one does not', () => {
  const cheap = two({ dayRate: 1000 });
  const before = cheap.t.db.snapshot();
  assert.equal(code(cheap.swap({ role: 'clerk' })), 'forbidden');
  assert.deepEqual(cheap.t.db.snapshot(), before);
  assert.equal(two().swap({ role: 'clerk' }).status, 200);
  assert.equal(two({ dayRate: 1999, deposit: 5 }).swap({ role: 'clerk' }).status, 200);
});
test('house: the till knows a refund', () => {
  const { t, swap } = two({ dayRate: 1000, deposit: 20000 });
  swap();
  assert.deepEqual(till(t, '2031-05-01'), [-1998, -1998]);
});
test('house: rev once, the event in the docs, the label', () => {
  const { t, swap } = two();
  const got = swap().body;
  assert.equal(got.rev, 3);
  assert.equal(got.statusLabel, 'Confirmed');
  assert.ok(documented(t));
});
test('handbook: one notice, in their language', () => {
  const texts = ['en', 'es'].map((language) => {
    const { t, swap } = two();
    t.db.shops.push({ ...ES[0], language });
    t.db.notices.length = 0;
    swap();
    assert.equal(t.db.notices.length, 1);
    assert.ok(realText(notices(t)[0]), JSON.stringify(notices(t)));
    return t.db.notices[0].text;
  });
  assert.notEqual(texts[0], texts[1]);
});
