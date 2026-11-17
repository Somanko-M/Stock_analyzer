import { z } from 'zod';

const credentials = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address.'),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
});

export const registerSchema = { body: credentials };
export const loginSchema = { body: credentials };
