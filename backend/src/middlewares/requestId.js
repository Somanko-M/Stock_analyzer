import { randomUUID } from 'node:crypto';

/** Attach a correlation id to every request/response (also logged on errors). */
export function requestId(req, res, next) {
  req.id = req.get('x-request-id') || randomUUID();
  res.set('X-Request-Id', req.id);
  next();
}
