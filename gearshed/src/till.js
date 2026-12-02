import { shopDay } from './shops.js';
import { findIn } from './store.js';

// What each payment kind does to the cash drawer and to the shop's income.
// A kind that is missing here is missing from the shop's count. Money kept
// from a deposit is income and moves no cash.
const KINDS = {
  charge: { cash: 1, income: 1 },
  deposit: { cash: 1, income: 0 },
  deposit_back: { cash: -1, income: 0 },
};

function isTraining(ctx, bookingId) {
  const booking = findIn(ctx.db.bookings, ctx.shopId, bookingId);
  return findIn(ctx.db.customers, ctx.shopId, booking.customerId).test;
}

export function till(ctx, day) {
  const sum = { day, cash: 0, income: 0 };
  for (const p of ctx.db.payments) {
    const kind = KINDS[p.kind];
    if (!kind || p.shopId !== ctx.shopId || shopDay(ctx, p.createdAt) !== day) continue;
    if (isTraining(ctx, p.bookingId)) continue;
    sum.cash += kind.cash * p.amount;
    sum.income += kind.income * p.amount;
  }
  return sum;
}
