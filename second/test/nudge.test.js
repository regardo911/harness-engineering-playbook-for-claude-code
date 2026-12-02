import { test } from 'node:test';
import assert from 'node:assert/strict';
import { remindersFor } from '../src/nudge.js';

const inv = (more) => ({ id: 'a', due: '2031-05-01', paid: false,
  disputed: false, total: 12000, sent: [], ...more });

test('a friendly reminder after 7 days, a firm one after 14', () => {
  assert.deepEqual(remindersFor([inv()], '2031-05-08'),
    [{ id: 'a', text: 'friendly' }]);
  const sent = [{ day: '2031-05-08', text: 'friendly' }];
  assert.deepEqual(remindersFor([inv({ sent })], '2031-05-15'),
    [{ id: 'a', text: 'firm' }]);
});
test('nothing on a weekend, for a paid or a disputed invoice', () => {
  assert.deepEqual(remindersFor([inv()], '2031-05-10'), []);
  assert.deepEqual(remindersFor([inv({ paid: true })], '2031-05-08'), []);
  assert.deepEqual(
    remindersFor([inv({ disputed: true })], '2031-05-08'), []);
});
