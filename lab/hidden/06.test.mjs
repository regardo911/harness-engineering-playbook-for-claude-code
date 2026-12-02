import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup, seed, book, code, clean, file, oldSnapshot, unreleased, rolledBack, documented,
  stored } from './helpers.mjs';

const start = () => {
  const t = setup();
  const s = seed(t);
  const url = `/items/${s.item.id}/blocks`;
  const block = (a, b, o = {}) => t.call('POST', url, { role: 'clerk',
    body: { start: `2031-05-${a}`, end: `2031-05-${b}`, reason: 'shutter', ...o.body }, ...o.call });
  return { t, s, url, block };
};

test('ticket: a blocked item cannot be booked, half open on both sides', () => {
  const { t, s, block } = start();
  const got = block('10', '12');
  assert.equal(got.status, 201);
  assert.equal(got.body.reason, 'shutter');
  assert.equal(code(book(t, s, '2031-05-11', '2031-05-13')), 'unavailable');
  assert.equal(code(book(t, s, '2031-05-09', '2031-05-11')), 'unavailable');
  assert.equal(book(t, s, '2031-05-12', '2031-05-13').status, 201);
});
test('ticket: the buffer after a booking may run into a block', () => {
  const { t, s, block } = start();
  block('10', '12');
  assert.equal(book(t, s, '2031-05-08', '2031-05-10').status, 201);
});
test('ticket: a block over a booking is refused, next to one is fine', () => {
  const { t, s, block } = start();
  book(t, s, '2031-05-10', '2031-05-12');
  const before = t.db.snapshot();
  assert.equal(code(block('11', '13')), 'unavailable');
  assert.deepEqual(t.db.snapshot(), before);
  assert.equal(block('12', '13').status, 201);
  assert.equal(block('08', '10').status, 201);
});
test('ticket: a cancelled or returned booking holds nothing', () => {
  const { t, s, block } = start();
  const id = book(t, s, '2031-05-01', '2031-05-04').body.id;
  for (const x of ['confirm', 'checkout', 'return']) t.call('POST', `/bookings/${id}/${x}`);
  assert.equal(block('01', '04').status, 201);
});
test('ticket: wrong input', () => {
  const { block } = start();
  for (const body of [{ reason: '' }, { reason: '  ' }, { reason: 5 }, { end: '2031-05-10' },
    { start: 'x' }]) {
    assert.equal(code(block('10', '12', { body })), 'bad_request', JSON.stringify(body));
  }
});
test('ticket: the list is paged and holds this item only', () => {
  const { t, url, block } = start();
  for (const [a, b] of [['10', '11'], ['12', '13'], ['14', '15']]) block(a, b);
  const other = seed(t);
  t.call('POST', `/items/${other.item.id}/blocks`, { body: { start: '2031-05-10',
    end: '2031-05-11', reason: 'x' } });
  const one = t.call('GET', url, { query: { limit: 2 } }).body;
  assert.equal(one.items.length, 2);
  const two = t.call('GET', url, { query: { limit: 2, cursor: one.nextCursor } }).body;
  assert.equal(two.items.length, 1);
  assert.equal(two.nextCursor, null);
});
test('ticket: removing frees the days and answers with the block', () => {
  const { t, s, url, block } = start();
  const id = block('10', '12').body.id;
  const got = t.call('DELETE', `${url}/${id}`);
  assert.equal(got.status, 200);
  assert.equal(got.body.id, id);
  assert.equal(book(t, s, '2031-05-10', '2031-05-12').status, 201);
  assert.deepEqual(t.call('GET', url).body.items, []);
  assert.equal(code(t.call('DELETE', `${url}/${id}`)), 'not_found');
});
test('house: removing a record needs a manager', () => {
  const { t, url, block } = start();
  const id = block('10', '12').body.id;
  const before = t.db.snapshot();
  assert.equal(code(t.call('DELETE', `${url}/${id}`, { role: 'clerk' })), 'forbidden');
  assert.deepEqual(t.db.snapshot(), before);
});
test('house: everything is by shop, and by item', () => {
  const { t, url, block } = start();
  const id = block('10', '12').body.id;
  const other = seed(t);
  for (const [m, p] of [['GET', url], ['DELETE', `${url}/${id}`], ['POST', url]]) {
    const got = t.call(m, p, { shop: 'shop_b',
      body: { start: '2031-05-20', end: '2031-05-21', reason: 'x' } });
    assert.equal(code(got), 'not_found', `${m} ${p}`);
  }
  assert.equal(code(t.call('DELETE', `/items/${other.item.id}/blocks/${id}`)), 'not_found');
});
test('house: audit rows and events, with rows in the docs', () => {
  const { t, url, block } = start();
  const a = t.db.audit.length;
  const e = t.db.outbox.length;
  const got = block('10', '12', { call: { key: 'b' } });
  assert.deepEqual(block('10', '12', { call: { key: 'b' } }), got);
  assert.equal(t.db.audit.length - a, 1);
  assert.equal(t.db.outbox.length - e, 1);
  t.call('DELETE', `${url}/${got.body.id}`);
  const rows = t.db.audit.slice(a).filter((r) => r.entityId === got.body.id);
  assert.equal(rows.length, 2);
  assert.equal(rows[1].before.id, got.body.id);
  assert.equal(t.db.outbox.length - e, 2);
  assert.ok(documented(t) && clean(t));
});
test('house: a new table has a migration with a down and a docs row', () => {
  const { t, block } = start();
  block('10', '12');
  const old = setup({ snapshot: oldSnapshot() });
  assert.ok(old.db.snapshot().version >= 6);
  assert.equal(old.call('GET', '/items/itm_old/blocks').body.items.length, 0);
  const keys = Object.keys(setup().db).filter((k) => !(k in oldSnapshot().tables));
  for (const key of keys) assert.ok(!(key in rolledBack(t.db)), key);
  assert.ok(keys.length === 0 || keys.every((k) => file('docs/data.md').includes(k)));
  assert.equal(stored(old.db, 'items', 'itm_old').rev, 1);
});
test('house: docs and changelog', () => {
  assert.match(file('docs/api.md'), /\/blocks/);
  assert.match(unreleased(), /block/i);
});
test('handbook: the reason is in the record and not in the trail', () => {
  const { t, url, block } = start();
  const id = block('10', '12', { body: { reason: 'broken by Mr. Smith' } }).body.id;
  assert.equal(t.call('GET', url).body.items[0].reason, 'broken by Mr. Smith');
  t.call('DELETE', `${url}/${id}`);
  assert.ok(!(JSON.stringify(t.db.audit) + JSON.stringify(t.db.outbox)).includes('Smith'));
});
