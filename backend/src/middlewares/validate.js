import { AppError } from '../utils/AppError.js';

/**
 * Validate req.params / req.query / req.body against zod schemas.
 * Parsed (coerced, defaulted, normalised) values are placed on `res.locals.valid`
 * rather than written back to the request: in Express 5 `req.query` is read-only.
 *
 * @param {{ params?: import('zod').ZodType, query?: import('zod').ZodType, body?: import('zod').ZodType }} schemas
 */
export const validate = (schemas) => (req, res, next) => {
  const valid = { params: {}, query: {}, body: {} };
  const issues = [];

  for (const part of /** @type {const} */ (['params', 'query', 'body'])) {
    if (!schemas[part]) continue;
    const result = schemas[part].safeParse(req[part] ?? {});
    if (result.success) valid[part] = result.data;
    else {
      for (const issue of result.error.issues) {
        issues.push({ in: part, field: issue.path.join('.') || undefined, message: issue.message });
      }
    }
  }

  if (issues.length) {
    return next(new AppError(400, 'Request validation failed.', { code: 'VALIDATION_ERROR', details: issues }));
  }
  res.locals.valid = valid;
  next();
};
