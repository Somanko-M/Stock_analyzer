import { z } from 'zod';

// Letters, digits and . - _ & (covers BRK.B, RELIANCE, M&M). Normalised to upper case.
export const symbolSchema = z
  .string()
  .trim()
  .min(1, 'symbol is required')
  .max(20, 'symbol is too long')
  .regex(/^[A-Za-z0-9._&-]+$/, 'symbol contains invalid characters')
  .transform((s) => s.toUpperCase());

const exchangeSchema = z
  .string()
  .trim()
  .min(1)
  .max(20)
  .regex(/^[A-Za-z0-9._-]+$/, 'exchange contains invalid characters')
  .transform((s) => s.toUpperCase())
  .optional();

export const INTERVALS = ['5min', '15min', '30min', '1h', '1day', '1week', '1month'];

export const searchStocksSchema = {
  query: z.object({
    q: z.string().trim().min(1, 'q is required').max(50, 'q is too long'),
    limit: z.coerce.number().int().min(1).max(30).default(10),
  }),
};

export const quoteSchema = {
  params: z.object({ symbol: symbolSchema }),
  query: z.object({ exchange: exchangeSchema }),
};

export const timeSeriesSchema = {
  params: z.object({ symbol: symbolSchema }),
  query: z.object({
    interval: z.enum(INTERVALS).default('1day'),
    outputsize: z.coerce.number().int().min(1).max(5000).default(90),
    order: z.enum(['asc', 'desc']).default('asc'),
    exchange: exchangeSchema,
  }),
};
