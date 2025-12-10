/**
 * Base error class for payment operations
 */
export class PaymentError extends Error {
  constructor(
    message: string,
    public code?: string,
    public statusCode?: number
  ) {
    super(message);
    this.name = 'PaymentError';
  }
}

/**
 * Authentication/Configuration error
 */
export class AuthenticationError extends PaymentError {
  constructor(message: string, code?: string) {
    super(message, code, 401);
    this.name = 'AuthenticationError';
  }
}

/**
 * Invalid request error
 */
export class InvalidRequestError extends PaymentError {
  constructor(message: string, code?: string) {
    super(message, code, 400);
    this.name = 'InvalidRequestError';
  }
}

/**
 * Payment declined error
 */
export class PaymentDeclinedError extends PaymentError {
  constructor(message: string, code?: string) {
    super(message, code, 402);
    this.name = 'PaymentDeclinedError';
  }
}

/**
 * Rate limit error
 */
export class RateLimitError extends PaymentError {
  constructor(message: string, public retryAfter?: number) {
    super(message, 'rate_limit_exceeded', 429);
    this.name = 'RateLimitError';
  }
}

/**
 * Network/API error
 */
export class ApiError extends PaymentError {
  constructor(message: string, code?: string, statusCode?: number) {
    super(message, code, statusCode || 500);
    this.name = 'ApiError';
  }
}
