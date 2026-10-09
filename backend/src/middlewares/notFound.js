import { AppError } from '../utils/AppError.js';

export function notFound(req, res, next) {
  next(new AppError(404, `Route not found: ${req.method} ${req.path}`, { code: 'ROUTE_NOT_FOUND' }));
}
