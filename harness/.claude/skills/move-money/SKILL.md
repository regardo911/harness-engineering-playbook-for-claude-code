---
name: move-money
description: Use when a ticket makes or changes a payment, price,
  discount, fee, refund or deposit in Gearshed. Covers rounding, who
  may do it, the agreed price and the till report.
---

# Move money

1. A request that makes a `refund` calls `requireManager(ctx)` first,
   and only when there is an amount to refund. A deposit that goes
   back needs no manager.
2. Use `pay`. A new payment kind gets a line in `KINDS` in
   `src/till.js`. Money kept from a deposit is income and no cash.
3. The price is the agreed one, stored on the booking or quote. `days`
   is after any discount, so it is not the rate.
4. `chargePercent` rounds down for what a customer pays.
   `refundPercent` rounds up for what they get back.
5. Split with `allocate`, so the parts add up.
6. Test an odd amount, an amount of 0, and the till report.
