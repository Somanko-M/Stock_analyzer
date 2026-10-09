/** An error whose message is safe to show to API clients. */
export class AppError extends Error {
  /**
   * @param {number} statusCode HTTP status
   * @param {string} message Client-facing message
   * @param {{ code?: string, details?: unknown, retryAfter?: number, cause?: unknown }} [options]
   */
  constructor(statusCode, message, { code, details, retryAfter, cause } = {}) {
    super(message, { cause });
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code ?? 'ERROR';
    this.details = details;
    this.retryAfter = retryAfter;
  }
}
