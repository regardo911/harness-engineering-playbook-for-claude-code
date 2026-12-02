# Changelog

## Unreleased

## 0.5.0

- Till report. (`GET /reports/till`)
- Status labels in English and Spanish.
- Retiring an item and blocking a customer need a manager.
- Closed days, notices and training customers.

## 0.4.0

- Bookings can be checked out and returned. (`POST /bookings/:id/checkout`,
  `POST /bookings/:id/return`)

## 0.3.0

- Item lists are paged with a cursor. (`GET /items`)

## 0.2.0

- Items carry a deposit. Old data gets a deposit of 0. (migration 002)
