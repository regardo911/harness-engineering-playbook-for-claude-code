# Error codes

Every error body is `{ "error": { "code", "message" } }`.

| Code | Status | Meaning |
|---|---|---|
| `bad_request` | 400 | The input is missing a field or has a wrong value |
| `forbidden` | 403 | A manager has to do this |
| `not_found` | 404 | No such record in this shop |
| `invalid_state` | 409 | The record is in a state that does not allow this |
| `unavailable` | 409 | The item is taken for those days |
| `idempotency_mismatch` | 409 | The key was used with a different body |
