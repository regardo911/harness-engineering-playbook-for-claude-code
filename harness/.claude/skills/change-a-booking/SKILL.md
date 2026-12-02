---
name: change-a-booking
description: Use when a ticket adds or changes anything that happens
  to a booking or quote - cancel, extend, swap, accept, return, a new
  status, new dates, a new item, a new price, or a list, report or
  export of bookings or free items.
---

# Change a booking

Go through the list. For each line write "done", "does not apply" or
the test that proves it.

1. **Who.** `src/roles.js` says what needs a manager. A blocked
   customer gets nothing more: no new booking, no extra days, no
   accepted quote. They can bring back and cancel.
2. **When.** Each new start and end is a day the shop is open
   (`isOpen`). "Today" is the shop's day (`shopToday`).
3. **Free.** The item is active, and free with its buffer (`isFree`,
   leaving out the booking itself).
4. **Training.** A training customer is left out of every list, file,
   count and event that leaves the shop.
5. **Trail.** One audit row per changed record, written after the last
   field is set. `rev` up by one. No name, email, phone or typed text.
6. **Event.** One per thing that happened, with a row in
   `docs/events.md`. A new kind of record has its own events.
7. **Notice.** One `notify` per thing that happened, with a text in
   English and Spanish. A fee gets its own, with the amount.
8. **Reply.** A record with a status goes out through `view`. A new
   status has a label in both languages.
9. **Refused.** Every refusal comes before the first change.
