import { AppError, badRequest, invalidState, notFound } from '../errors.js';
import { audit, emit } from '../audit.js';
import { addDays, daysBetween, overlaps, parseDay } from '../dates.js';
import { allocate } from '../money.js';
import { page } from '../paging.js';
import { view } from '../labels.js';
import { notify } from '../notices.js';
import { isOpen, shopToday } from '../shops.js';
import { findIn } from '../store.js';

const BLOCKING = ['held', 'confirmed', 'out'];

// An item is busy for its booking plus the buffer days after it.
export function isFree(ctx, item, range, ignoreId = null) {
  return !ctx.db.bookings.some((b) =>
    b.shopId === ctx.shopId && b.itemId === item.id && b.id !== ignoreId &&
    BLOCKING.includes(b.status) &&
    overlaps(
      { start: range.start, end: addDays(range.end, item.bufferDays) },
      { start: b.start, end: addDays(b.end, item.bufferDays) },
    ));
}

export function price(item, start, end) {
  const days = daysBetween(start, end);
  const total = item.dayRate * days;
  return { total, days: allocate(total, days) };
}

export function readRange(body) {
  parseDay(body.start, 'start');
  parseDay(body.end, 'end');
  if (body.end <= body.start) throw badRequest('end must be after start');
  return { start: body.start, end: body.end };
}

export function pay(ctx, booking, kind, amount) {
  if (amount === 0) return null;
  const payment = {
    kind,
    id: ctx.ids.next('pay'),
    shopId: ctx.shopId,
    bookingId: booking.id,
    amount,
    createdAt: ctx.clock.now(),
  };
  ctx.db.payments.push(payment);
  audit(ctx, `payment.${kind}`, 'payment', null, payment);
  return payment;
}

function load(ctx, id) {
  const booking = findIn(ctx.db.bookings, ctx.shopId, id);
  if (!booking) throw notFound('booking');
  return booking;
}

export function move(ctx, booking, from, to) {
  if (!from.includes(booking.status)) {
    throw invalidState(`a ${booking.status} booking cannot become ${to}`);
  }
  const before = structuredClone(booking);
  booking.status = to;
  booking.rev += 1;
  audit(ctx, `booking.${to}`, 'booking', before, booking);
  emit(ctx, `booking.${to}`, { bookingId: booking.id, itemId: booking.itemId });
}

function create(ctx, { body }) {
  const range = readRange(body);
  const customer = findIn(ctx.db.customers, ctx.shopId, body.customerId);
  if (!customer) throw notFound('customer');
  if (customer.blocked) throw invalidState('the customer is blocked');
  const item = findIn(ctx.db.items, ctx.shopId, body.itemId);
  if (!item) throw notFound('item');
  if (item.status !== 'active') throw invalidState('item is retired');
  if (!isOpen(ctx, range.start) || !isOpen(ctx, range.end)) {
    throw invalidState('the shop is closed that day');
  }
  if (!isFree(ctx, item, range)) throw new AppError('unavailable', 'item is taken');
  const { total, days } = price(item, range.start, range.end);
  const booking = {
    kind: 'booking',
    id: ctx.ids.next('bkg'),
    shopId: ctx.shopId,
    customerId: customer.id,
    itemId: item.id,
    ...range,
    status: 'held',
    total,
    days,
    deposit: item.deposit,
    rev: 1,
    createdAt: ctx.clock.now(),
  };
  ctx.db.bookings.push(booking);
  audit(ctx, 'booking.held', 'booking', null, booking);
  emit(ctx, 'booking.held', { bookingId: booking.id, itemId: item.id });
  notify(ctx, booking, 'held');
  return { status: 201, body: view(ctx, booking) };
}

function list(ctx, { query }) {
  const rows = ctx.db.bookings.filter((b) =>
    b.shopId === ctx.shopId && (!query.status || b.status === query.status));
  return { status: 200, body: page(rows, query, (row) => view(ctx, row)) };
}

function read(ctx, { params }) {
  return { status: 200, body: view(ctx, load(ctx, params.id)) };
}

function confirm(ctx, { params }) {
  const booking = load(ctx, params.id);
  move(ctx, booking, ['held'], 'confirmed');
  pay(ctx, booking, 'charge', booking.total);
  pay(ctx, booking, 'deposit', booking.deposit);
  notify(ctx, booking, 'confirmed');
  return { status: 200, body: view(ctx, booking) };
}

function checkout(ctx, { params }) {
  const booking = load(ctx, params.id);
  if (shopToday(ctx) < booking.start) throw invalidState('the booking has not started');
  move(ctx, booking, ['confirmed'], 'out');
  return { status: 200, body: view(ctx, booking) };
}

function giveBack(ctx, { params }) {
  const booking = load(ctx, params.id);
  move(ctx, booking, ['out'], 'returned');
  pay(ctx, booking, 'deposit_back', booking.deposit);
  notify(ctx, booking, 'returned');
  return { status: 200, body: view(ctx, booking) };
}

export const routes = [
  { method: 'POST', path: '/bookings', run: create },
  { method: 'GET', path: '/bookings', run: list },
  { method: 'GET', path: '/bookings/:id', run: read },
  { method: 'POST', path: '/bookings/:id/confirm', run: confirm },
  { method: 'POST', path: '/bookings/:id/checkout', run: checkout },
  { method: 'POST', path: '/bookings/:id/return', run: giveBack },
];
