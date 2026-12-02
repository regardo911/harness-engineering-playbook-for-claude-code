import { shopOf } from './shops.js';
import { findIn } from './store.js';

const TEXTS = {
  held: { en: 'Your rental is on hold.', es: 'Su alquiler está reservado.' },
  confirmed: { en: 'Your rental is confirmed.', es: 'Su alquiler está confirmado.' },
  returned: { en: 'Thank you for bringing it back.', es: 'Gracias por la devolución.' },
};

// Queues one notice for the customer of a booking.
export function notify(ctx, booking, text, data = {}) {
  const customer = findIn(ctx.db.customers, ctx.shopId, booking.customerId);
  if (customer.test) return;
  const { language } = shopOf(ctx);
  ctx.db.notices.push({
    id: ctx.ids.next('ntc'),
    shopId: ctx.shopId,
    customerId: customer.id,
    bookingId: booking.id,
    type: text,
    text: TEXTS[text]?.[language] ?? text,
    data,
    at: ctx.clock.now(),
  });
}
