import { prisma } from '../config/database.js';

const select = { id: true, symbol: true, addedAt: true };

export const watchlistService = {
  list(userId) {
    return prisma.watchlist.findMany({ where: { userId }, orderBy: { addedAt: 'desc' }, select });
  },

  /** Idempotent add. Returns { item, created }. */
  async add(userId, symbol) {
    const { count } = await prisma.watchlist.createMany({ data: [{ userId, symbol }], skipDuplicates: true });
    const item = await prisma.watchlist.findUniqueOrThrow({ where: { userId_symbol: { userId, symbol } }, select });
    return { item, created: count > 0 };
  },

  /** Returns true if a row was deleted. */
  async remove(userId, symbol) {
    const { count } = await prisma.watchlist.deleteMany({ where: { userId, symbol } });
    return count > 0;
  },
};
