# Stored fields by migration

Every stored record a request can change carries `rev`. It starts at 1 and
goes up by one with each change. The desktop app uses it to see that its
copy is old.

| Migration | Field | Old records get |
|---|---|---|
| 002 | `items.deposit`, `bookings.deposit` | 0 |
| 003 | `outbox.status` | `pending` |
| 004 | `items.rev`, `customers.rev`, `bookings.rev` | 1 |
| 005 | `notices` | an empty table |
| 005 | `customers.blocked`, `customers.test` | `false` |
| 005 | `shops.closedDays` | an empty list |
