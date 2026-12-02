---
name: store-a-field
description: Use when a ticket makes Gearshed store something new - a
  new field on an item, customer, booking or event, a new table, or a
  new kind of record. Covers the migration, old data and the trail.
---

# Store a field

1. Add a migration with the next number and put it in the index. Never
   edit an old one.
2. `up` gives every old record a value that is true for it. Work it
   out from what is stored (`total` and `days` hold the agreed price).
   Do not read the item's price of today.
3. `down` takes out everything `up` put in, also a table.
4. Set the field where new records are made, also in `emit`.
5. Add a row to `docs/data.md` for each field: `bookings.lateFee`.
6. A new kind of record has `rev`, starting at 1, lookups by shop, its
   own audit rows and its own events.
7. Is it text that staff type? The record keeps it. Take it out of the
   audit row in `withoutPrivate`, and never put it in an event.
8. Does it point at a record that can move or merge? Follow the whole
   chain when you read it.

Test: load a save file of the version before, then run `down`.
