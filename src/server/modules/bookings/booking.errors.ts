export class DuplicateBookingIdempotencyKeyError extends Error {
  constructor() {
    super("Duplicate booking idempotency key");
    this.name = "DuplicateBookingIdempotencyKeyError";
  }
}
