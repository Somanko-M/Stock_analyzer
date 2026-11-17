import { createHmac, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { prisma } from '../config/database.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const scrypt = promisify(scryptCallback);
const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7;
const publicUser = { id: true, email: true, createdAt: true };
const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
const sign = (value) => createHmac('sha256', env.AUTH_TOKEN_SECRET).update(value).digest('base64url');

export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = await scrypt(password, salt, 64);
  return `scrypt$${salt}$${Buffer.from(hash).toString('hex')}`;
}

async function passwordMatches(password, stored) {
  const [algorithm, salt, savedHash] = String(stored).split('$');
  if (algorithm !== 'scrypt' || !salt || !savedHash) return false;
  const derived = Buffer.from(await scrypt(password, salt, 64));
  const expected = Buffer.from(savedHash, 'hex');
  return expected.length === derived.length && timingSafeEqual(expected, derived);
}

export function createToken(userId) {
  const payload = encode({ sub: userId, exp: Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS });
  return `${payload}.${sign(payload)}`;
}

export async function userFromToken(token) {
  const [payload, signature] = String(token || '').split('.');
  const expectedSignature = sign(payload);
  if (!payload || !signature || signature.length !== expectedSignature.length || !timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSignature))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data.sub || !data.exp || data.exp < Math.floor(Date.now() / 1000)) return null;
    return prisma.user.findUnique({ where: { id: data.sub }, select: publicUser });
  } catch { return null; }
}

export const authService = {
  async register(email, password) {
    const exists = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (exists) throw new AppError(409, 'An account with this email already exists.', { code: 'EMAIL_IN_USE' });
    const user = await prisma.user.create({ data: { email, passwordHash: await hashPassword(password) }, select: publicUser });
    return { user, token: createToken(user.id) };
  },
  async login(email, password) {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !(await passwordMatches(password, user.passwordHash))) {
      throw new AppError(401, 'Email or password is incorrect.', { code: 'INVALID_CREDENTIALS' });
    }
    return { user: { id: user.id, email: user.email, createdAt: user.createdAt }, token: createToken(user.id) };
  },
};
