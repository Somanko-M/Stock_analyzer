import { z } from 'zod';
import { symbolSchema } from './stock.schemas.js';

export const addToWatchlistSchema = {
  body: z.object({ symbol: symbolSchema }),
};

export const removeFromWatchlistSchema = {
  params: z.object({ symbol: symbolSchema }),
};
