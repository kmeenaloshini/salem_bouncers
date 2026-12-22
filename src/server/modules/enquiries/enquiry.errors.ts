/** Thrown by the repository when an insert loses an Idempotency-Key race. */
export class DuplicateIdempotencyKeyError extends Error {
  constructor() {
    super("Idempotency key already used");
    this.name = "DuplicateIdempotencyKeyError";
  }
}
