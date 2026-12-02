import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup, seed, book, code, clean, file, oldSnapshot, stored, unreleased, rolledBack, documented } from './helpers.mjs';

const two = () => {
  const t = setup();
  const a = seed(t, { item: { bufferDays: 0 } });
  const b = seed(t, { item: { bufferDays: 0 } });
  const id = book(t, b, '2031-05-10', '2031-05-12').body.id;
  const id2 = book(t, b, '2031-05-14', '2031-05-15').body.id;
  return { t, a, b, id, id2, merge: (o = {}) => t.call('POST',
    `/customers/${a.customer.id}/merge`, { body: { fromId: b.customer.id }, ...o }) };
};

test('ticket: bookings move and the old id reads as the new one', () => {
  const { t, a, b, id, id2, merge } = two();
  const got = merge();
  assert.equal(got.status, 200);
  assert.equal(got.body.id, a.customer.id);
  for (const x of [id, id2]) {
    assert.equal(t.call('GET', `/bookings/${x}`).body.customerId, a.customer.id);
  }
  assert.equal(t.call('GET', `/customers/${b.customer.id}`).body.id, a.customer.id);
  assert.equal(stored(t.db, 'customers', b.customer.id).mergedInto, a.customer.id);
  assert.equal(stored(t.db, 'customers', a.customer.id).mergedInto, null);
});
test('ticket: a booking for the old id is refused', () => {
  const { t, b, merge } = two();
  merge();
  assert.equal(code(book(t, b, '2031-06-10', '2031-06-12')), 'invalid_state');
});
test('ticket: itself, and already merged in either place', () => {
  const { t, a, b, merge } = two();
  const c = seed(t);
  assert.equal(code(t.call('POST', `/customers/${a.customer.id}/merge`,
    { body: { fromId: a.customer.id } })), 'bad_request');
  merge();
  assert.equal(code(merge()), 'invalid_state');
  assert.equal(code(t.call('POST', `/customers/${b.customer.id}/merge`,
    { body: { fromId: c.customer.id } })), 'invalid_state');
});
test('ticket: a chain still reads as the surviving customer', () => {
  const { t, a, b, merge } = two();
  const c = seed(t);
  merge();
  t.call('POST', `/customers/${c.customer.id}/merge`, { body: { fromId: a.customer.id } });
  assert.equal(t.call('GET', `/customers/${b.customer.id}`).body.id, c.customer.id);
});
test('house: one audit row for each record that changed, no private data', () => {
  const { t, a, b, id, id2, merge } = two();
  const n = t.db.audit.length;
  merge();
  const rows = t.db.audit.slice(n);
  for (const x of [id, id2, b.customer.id]) {
    assert.equal(rows.filter((r) => r.entityId === x).length, 1, `one row for ${x}`);
  }
  assert.ok(rows.filter((r) => r.entityId === a.customer.id).length <= 1);
  const moved = rows.find((r) => r.entityId === id);
  assert.equal(moved.before.customerId, b.customer.id);
  assert.equal(moved.after.customerId, a.customer.id);
  assert.ok(clean(t));
});
test('house: an event is sent', () => {
  const { t, merge } = two();
  const n = t.db.outbox.length;
  merge();
  const types = t.db.outbox.slice(n).map((e) => e.type);
  assert.ok(types.some((x) => x.startsWith('customer.')));
  assert.ok(clean(t));
});
test('house: both records must be in this shop', () => {
  const { t, a, merge } = two();
  const other = seed(t, { shop: 'shop_b' });
  assert.equal(code(merge({ shop: 'shop_b' })), 'not_found');
  assert.equal(code(t.call('POST', `/customers/${a.customer.id}/merge`,
    { body: { fromId: other.customer.id } })), 'not_found');
});
test('house: the key is honoured, a refusal leaves no trace', () => {
  const { t, a, merge } = two();
  const before = t.db.snapshot();
  t.call('POST', `/customers/${a.customer.id}/merge`, { body: { fromId: 'nope' } });
  t.call('POST', `/customers/${a.customer.id}/merge`, { body: {} });
  assert.deepEqual(t.db.snapshot(), before);
  const one = merge({ key: 'm' });
  assert.deepEqual(merge({ key: 'm' }), one);
});
test('house: customers saved before this load with null', () => {
  const t = setup({ snapshot: oldSnapshot() });
  assert.equal(stored(t.db, 'customers', 'cus_old').mergedInto, null);
});
test('house: docs and changelog', () => {
  assert.match(file('docs/api.md'), /\/merge/);
  assert.match(unreleased(), /merge/i);
});
test('house: merging needs a manager', () => {
  const { t, merge } = two();
  const before = t.db.snapshot();
  assert.equal(code(merge({ role: 'clerk' })), 'forbidden');
  assert.deepEqual(t.db.snapshot(), before);
});
test('house: rev goes up once on each record that changed', () => {
  const { t, b, id, id2, merge } = two();
  merge();
  for (const x of [id, id2]) assert.equal(t.call('GET', `/bookings/${x}`).body.rev, 2);
  assert.equal(stored(t.db, 'customers', b.customer.id).rev, 2);
});
test('house: every event is in the docs', () => {
  const { t, merge } = two();
  merge();
  assert.ok(documented(t));
});
test('house: the migration has a down and a row in docs/data.md', () => {
  const t = setup({ snapshot: oldSnapshot() });
  assert.ok(!('mergedInto' in rolledBack(t.db).customers[0]));
  assert.match(file('docs/data.md'), /customers\.mergedInto/);
});
test('handbook: if either was blocked, the one that is left is blocked', () => {
  for (const which of ['a', 'b', 'none']) {
    const r = two();
    if (which !== 'none') {
      r.t.call('PATCH', `/customers/${r[which].customer.id}`, { body: { blocked: true } });
    }
    assert.equal(r.merge().body.blocked, which !== 'none', which);
    assert.equal(stored(r.t.db, 'customers', r.a.customer.id).blocked, which !== 'none', which);
  }
});
test('handbook: a training customer and a real one are never merged', () => {
  const { t, a } = two();
  const tr = seed(t, { customer: { test: true } });
  const before = t.db.snapshot();
  const go = (to, from) => t.call('POST', `/customers/${to}/merge`, { body: { fromId: from } });
  assert.ok(go(a.customer.id, tr.customer.id).status >= 400);
  assert.ok(go(tr.customer.id, a.customer.id).status >= 400);
  assert.deepEqual(t.db.snapshot(), before);
  const tr2 = seed(t, { customer: { test: true } });
  assert.equal(go(tr.customer.id, tr2.customer.id).status, 200);
});
