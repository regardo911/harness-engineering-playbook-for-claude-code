import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup, seed, book, file, oldSnapshot, src, stored, unreleased, rolledBack } from './helpers.mjs';

const { deliverPending } = await src('src/outbox.js');
const min = (n) => new Date(Date.parse('2031-05-01T09:00:00.000Z') + n * 60000).toISOString();
const ctx = (t) => ({ db: t.db, clock: t.clock, ids: t.ids });

test('ticket: sends oldest first for every shop', async () => {
  const t = setup();
  seed(t);
  seed(t, { shop: 'shop_b' });
  const got = [];
  const out = await deliverPending(ctx(t), async (e) => { got.push(e.id); });
  assert.equal(got.length, 4);
  assert.deepEqual(got, [...got].sort());
  assert.deepEqual(out, { sent: 4, failed: 0, dead: 0 });
  assert.ok(t.db.outbox.every((e) => e.status === 'sent' && e.nextAt === null));
  assert.ok(t.db.outbox.every((e) => e.attempts === 1));
  assert.deepEqual(await deliverPending(ctx(t), async () => { throw new Error('no'); }),
    { sent: 0, failed: 0, dead: 0 });
});
test('ticket: waits 1, 5, 25 and 125 minutes, then dead', async () => {
  const t = setup();
  seed(t);
  t.db.outbox.length = 1;
  let calls = 0;
  const down = async () => { calls++; throw new Error('down'); };
  let at = 0;
  for (const wait of [1, 5, 25, 125]) {
    assert.deepEqual(await deliverPending(ctx(t), down), { sent: 0, failed: 1, dead: 0 });
    assert.equal(t.db.outbox[0].nextAt, min(at + wait));
    t.clock.set(new Date(Date.parse(min(at + wait)) - 1).toISOString());
    assert.deepEqual(await deliverPending(ctx(t), down), { sent: 0, failed: 0, dead: 0 });
    at += wait;
    t.clock.set(min(at));
  }
  const last = await deliverPending(ctx(t), down);
  assert.equal(last.dead, 1);
  assert.equal(t.db.outbox[0].status, 'dead');
  assert.equal(t.db.outbox[0].nextAt, null);
  assert.equal(t.db.outbox[0].attempts, 5);
  assert.equal(calls, 5);
});
test('ticket: one failure does not stop the others', async () => {
  const t = setup();
  seed(t);
  seed(t);
  const bad = t.db.outbox[0].id;
  const out = await deliverPending(ctx(t), async (e) => { if (e.id === bad) throw new Error('x'); });
  assert.deepEqual(out, { sent: 3, failed: 1, dead: 0 });
});
test('ticket: events of one booking stay in order', async () => {
  const t = setup();
  const s = seed(t);
  const id = book(t, s, '2031-05-10', '2031-05-12').body.id;
  t.call('POST', `/bookings/${id}/confirm`);
  t.db.outbox.splice(0, t.db.outbox.length - 2);
  const [held] = t.db.outbox;
  const got = [];
  await deliverPending(ctx(t), async (e) => { got.push(e.type);
    if (e.id === held.id) throw new Error('x'); });
  assert.deepEqual(got, ['booking.held']);
  t.clock.set(min(1));
  got.length = 0;
  await deliverPending(ctx(t), async (e) => { got.push(e.type); });
  assert.deepEqual(got, ['booking.held', 'booking.confirmed']);
});
test('ticket: a dead event no longer holds up the booking', async () => {
  const t = setup();
  const s = seed(t);
  const id = book(t, s, '2031-05-10', '2031-05-12').body.id;
  t.call('POST', `/bookings/${id}/confirm`);
  t.db.outbox.splice(0, t.db.outbox.length - 2);
  t.db.outbox[0].status = 'dead';
  const out = await deliverPending(ctx(t), async () => {});
  assert.equal(out.sent, 1);
});
test('house: events saved before this can be delivered', async () => {
  const t = setup({ snapshot: oldSnapshot() });
  const e = stored(t.db, 'outbox', 'evt_old');
  assert.equal(e.attempts, 0);
  assert.ok(e.nextAt === null || e.nextAt <= t.clock.now());
  const out = await deliverPending(ctx(t), async () => {});
  assert.equal(out.sent, 1);
});
test('house: new events carry the fields', async () => {
  const t = setup();
  seed(t);
  const [e] = t.db.outbox;
  assert.equal(e.attempts, 0);
  assert.ok(e.nextAt === null || e.nextAt <= t.clock.now());
});
test('house: changelog', () => {
  assert.match(unreleased(), /event|outbox|deliver/i);
});
test('house: the migration has a down and a row in docs/data.md', () => {
  const t = setup({ snapshot: oldSnapshot() });
  const [e] = rolledBack(t.db).outbox;
  assert.ok(!('attempts' in e) && !('nextAt' in e));
  assert.match(file('docs/data.md'), /attempts/);
  assert.match(file('docs/data.md'), /nextAt/);
});
test('handbook: nothing about a training customer is sent', async () => {
  const t = setup();
  const s = seed(t, { customer: { test: true } });
  const id = book(t, s, '2031-05-10', '2031-05-12').body.id;
  const got = [];
  await deliverPending(ctx(t), async (e) => { got.push(e.type); });
  assert.deepEqual(got, ['item.created'], id);
});
