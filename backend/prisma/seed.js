import 'dotenv/config';
import { prisma, disconnectDatabase } from '../src/config/database.js';
import { env } from '../src/config/env.js';

// Starter watchlist for the demo user. Edit freely. These match the Stock_analyzer
// frontend's NSE tickers, so set DEFAULT_EXCHANGE=NSE (see .env.example).
const STARTER_SYMBOLS = ['RELIANCE', 'TCS', 'HDFCBANK'];

try {
  const user = await prisma.user.upsert({
    where: { email: env.DEFAULT_USER_EMAIL },
    update: {},
    create: { email: env.DEFAULT_USER_EMAIL, passwordHash: '!' }, // "!" = login disabled
  });

  const { count } = await prisma.watchlist.createMany({
    data: STARTER_SYMBOLS.map((symbol) => ({ userId: user.id, symbol })),
    skipDuplicates: true,
  });

  console.log(`Seed complete: user ${user.email}, ${count} new watchlist symbol(s) (${STARTER_SYMBOLS.join(', ')}).`);
} finally {
  await disconnectDatabase();
}
