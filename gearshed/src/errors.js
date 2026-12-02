export const CODES = {
  bad_request: 400,
  forbidden: 403,
  not_found: 404,
  invalid_state: 409,
  unavailable: 409,
  idempotency_mismatch: 409,
};

export class AppError extends Error {
  constructor(code, message) {
    super(message);
    if (!(code in CODES)) throw new Error(`unknown error code: ${code}`);
    this.code = code;
    this.status = CODES[code];
  }
}

export const badRequest = (message) => new AppError('bad_request', message);
export const notFound = (what) => new AppError('not_found', `${what} not found`);
export const invalidState = (message) => new AppError('invalid_state', message);
