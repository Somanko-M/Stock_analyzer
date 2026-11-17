import { Router } from 'express';
import { login, me, register } from '../controllers/auth.controller.js';
import { currentUser } from '../middlewares/currentUser.js';
import { validate } from '../middlewares/validate.js';
import { loginSchema, registerSchema } from '../validators/auth.schemas.js';

const router = Router();
router.post('/register', validate(registerSchema), register);
router.post('/login', validate(loginSchema), login);
router.get('/me', currentUser, me);
export default router;
