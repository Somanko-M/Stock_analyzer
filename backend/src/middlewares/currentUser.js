import { prisma } from '../config/database.js';
import { env } from '../config/env.js';

let defaultUserId;

/**
 * PLACEHOLDER AUTH. The API has no login yet, so every request acts as one
 * shared demo user (DEFAULT_USER_EMAIL). Replace this middleware with real
 * authentication (e.g. verify a JWT / session and set `req.user`) before
 * exposing the watchlist routes to more than one person; the controllers only
 * depend on `req.user.id`.
 *
 * The "!" in passwordHash is not a valid hash, so this account can never log in.
 */
export async function currentUser(req, res, next) {
  try {
    if (!defaultUserId) {
      const user = await prisma.user.upsert({
        where: { email: env.DEFAULT_USER_EMAIL },
        update: {},
        create: { email: env.DEFAULT_USER_EMAIL, passwordHash: '!' },
        select: { id: true },
      });
      defaultUserId = user.id;
    }
    req.user = { id: defaultUserId };
    next();
  } catch (err) {
    next(err);
  }
}
