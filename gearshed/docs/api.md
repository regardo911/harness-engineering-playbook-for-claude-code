# API

Send `x-shop-id` and `x-actor` with every request, and `x-role: manager`
for a manager. Days are `YYYY-MM-DD`.
A booking covers its start day and stops before its end day. Amounts are
whole cents.

| Method | Path | Notes |
|---|---|---|
| POST | `/items` | `name`, `dayRate`, `deposit`, `bufferDays` |
| GET | `/items` | `limit`, `cursor` |
| GET | `/items/:id` | |
| PATCH | `/items/:id` | `name`, `dayRate`, `deposit`, `status` (manager) |
| POST | `/customers` | `name`, `email`, `phone`, `test` |
| GET | `/customers/:id` | |
| PATCH | `/customers/:id` | `blocked` (manager) |
| POST | `/bookings` | `customerId`, `itemId`, `start`, `end` |
| GET | `/bookings` | `limit`, `cursor`, `status` |
| GET | `/bookings/:id` | |
| POST | `/bookings/:id/confirm` | takes the rental charge and the deposit |
| POST | `/bookings/:id/checkout` | from the start day on |
| POST | `/bookings/:id/return` | gives the deposit back |
| GET | `/reports/till` | `day`; cash and income of one shop day |

`POST` routes accept an `idempotency-key` header. The same key with the
same body returns the first answer again.
