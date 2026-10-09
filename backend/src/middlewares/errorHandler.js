import { ZodError } from 'zod';
import { AppError } from '../utils/AppError.js';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { redact } from '../utils/redact.js';

/** Convert anything thrown into an AppError that is safe to send to clients. */
function normalize(err) {
  if (err instanceof AppError) return err;

  if (err instanceof ZodError) {
    return new AppError(400, 'Request validation failed.', {
      code: 'VALIDATION_ERROR',
      details: err.issues.map((i) => ({ field: i.path.join('.') || undefined, message: i.message })),
    });
  }

  // body-parser (express.json) errors
  if (err?.type === 'entity.parse.failed') return new AppError(400, 'Request body is not valid JSON.', { code: 'INVALID_JSON' });
  if (err?.type === 'entity.too.large') return new AppError(413, 'Request body is too large.', { code: 'PAYLOAD_TOO_LARGE' });

  // Prisma
  if (err?.name === 'PrismaClientKnownRequestError') {
    if (err.code === 'P2002') return new AppError(409, 'Resource already exists.', { code: 'CONFLICT' });
    if (err.code === 'P2025') return new AppError(404, 'Resource not found.', { code: 'NOT_FOUND' });
    if (err.code === 'P1001' || err.code === 'P1002' || err.code === 'P2024') {
      return new AppError(503, 'Database is temporarily unavailable.', { code: 'DATABASE_UNAVAILABLE' });
    }
  }
  if (err?.name === 'PrismaClientInitializationError') {
    return new AppError(503, 'Database is temporarily unavailable.', { code: 'DATABASE_UNAVAILABLE' });
  }

  return new AppError(500, 'Internal server error.', { code: 'INTERNAL_ERROR', cause: err });
}

// Express identifies error middleware by its 4-argument signature; `next` must stay.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  const appError = normalize(err);

  if (appError.statusCode >= 500) {
    logger.error(`[${req.id}] ${req.method} ${req.originalUrl} -> ${appError.statusCode} ${appError.code}`, appError.cause);
  }
  if (appError.retryAfter) res.set('Retry-After', String(appError.retryAfter));

  // res.status(appError.statusCode).json({
  //   error: {
  //     code: appError.code,
  //     message: redact(appError.message),
  //     ...(appError.details !== undefined && { details: appError.details }),
  //     requestId: req.id,
  //     // Dev-only hint for unexpected failures; never sent in production.
  //     ...(!env.isProduction && appError.cause && { debug: redact(appError.cause.message ?? '') }),
  //   },
  // });
  // Change this line in errorHandler.js:
  const status = typeof err.statusCode === 'number' ? err.statusCode : (typeof err.status === 'number' ? err.status : 500);

  res.status(status).json({
    error: {
      code: err.code || 'INTERNAL_SERVER_ERROR',
      message: err.message || 'An unexpected error occurred.',
      details: err.details,
      requestId: req.id,
    },
  });
}
