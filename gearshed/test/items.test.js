import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup, seed } from './helpers.js';

test('another shop cannot see an item', () => {
  const t = setup();
  const { item } = seed(t);
  const got = t.call('GET', `/items/${item.id}`, { shop: 'shop_b' });
  assert.equal(got.status, 404);
  assert.equal(got.body.error.code, 'not_found');
});

test('lists are paged with a cursor', () => {
  const t = setup();
  for (let i = 0; i < 5; i++) seed(t, { item: { name: `Lens ${i}` } });
  const one = t.call('GET', '/items', { query: { limit: 3 } }).body;
  assert.equal(one.items.length, 3);
  const two = t.call('GET', '/items', { query: { limit: 3, cursor: one.nextCursor } }).body;
  assert.equal(two.items.length, 2);
  assert.equal(two.nextCursor, null);
});

test('amounts are whole cents', () => {
  const t = setup();
  const got = t.call('POST', '/items', { body: { name: 'Lens', dayRate: 19.99 } });
  assert.equal(got.body.error.code, 'bad_request');
});

test('audit rows do not hold a customer name, email or phone', () => {
  const t = setup();
  seed(t);
  const log = JSON.stringify(t.db.audit) + JSON.stringify(t.db.outbox);
  for (const secret of ['Ana Ruiz', 'ana@example.com', '555-0101']) {
    assert.ok(!log.includes(secret));
  }
});

test('old data loads', () => {
  const t = setup({
    snapshot: {
      version: 1,
      tables: {
        items: [{ kind: 'item', id: 'itm_old', shopId: 'shop_a', name: 'Tripod', dayRate: 500,
          bufferDays: 0, status: 'active', createdAt: '2030-01-01T00:00:00.000Z' }],
        customers: [], bookings: [], payments: [], audit: [], outbox: [], keys: [],
      },
    },
  });
  assert.equal(t.call('GET', '/items/itm_old').body.deposit, 0);
});

test('retiring an item needs a manager', () => {
  const t = setup();
  const { item } = seed(t);
  const body = { status: 'retired' };
  const retire = (role) => t.call('PATCH', `/items/${item.id}`, { role, body });
  assert.equal(retire().body.error.code, 'forbidden');
  assert.equal(retire('manager').body.statusLabel, 'Retired');
});
