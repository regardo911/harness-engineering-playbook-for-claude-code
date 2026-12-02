# Customers

A customer record is made at the counter from an ID card. The email is
stored in lower case.

**Blocked customers.** A manager can block a customer (`blocked`) after
unpaid damage. A blocked customer keeps what they have: they can bring gear
back, cancel, and get their deposit. They do not get more. No new booking,
no extra days, no accepted quote. Two records of one person are one person:
if either was blocked, the one that is left is blocked.

**Training customers.** New staff practice with customers that have `test`
set. Training data is in the same tables. It must not show in anything we
count, hand out or send: the till, files for the accountant, numbers for the
owner, events to partners. A training customer and a real one are never the same person.

**Regulars.** We do not have a loyalty program. Please stop asking.
