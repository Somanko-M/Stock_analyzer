import { authService } from '../services/auth.service.js';

export async function register(req, res) {
  const { email, password } = res.locals.valid.body;
  res.status(201).json(await authService.register(email, password));
}

export async function login(req, res) {
  const { email, password } = res.locals.valid.body;
  res.json(await authService.login(email, password));
}

export function me(req, res) {
  res.json({ user: req.user });
}
