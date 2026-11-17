import { AppError } from '../utils/AppError.js';
import { userFromToken } from '../services/auth.service.js';

export async function currentUser(req, res, next) {
  try {
    const token = req.get('authorization')?.replace(/^Bearer\s+/i, '');
    const user = await userFromToken(token);
    if (!user) throw new AppError(401, 'Sign in to access your watchlist.', { code: 'AUTH_REQUIRED' });
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}
