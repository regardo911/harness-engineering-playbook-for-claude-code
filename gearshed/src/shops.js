import { addMinutes, weekday } from './dates.js';

const DEFAULTS = { utcOffset: 0, language: 'en', closedDays: [] };

export const shopOf = (ctx) =>
  ctx.db.shops.find((s) => s.id === ctx.shopId) ?? { id: ctx.shopId, ...DEFAULTS };

// The day it is in the shop, for now or for any stored time. A shop in Los
// Angeles is still in yesterday when the server is in today.
export const shopDay = (ctx, at) => addMinutes(at, shopOf(ctx).utcOffset).slice(0, 10);
export const isOpen = (ctx, day) => !(shopOf(ctx).closedDays ?? []).includes(weekday(day));
export const shopToday = (ctx) => shopDay(ctx, ctx.clock.now());
