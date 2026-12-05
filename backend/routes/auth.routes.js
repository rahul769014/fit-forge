import { Router } from 'express';
import {
  forgotPassword,
  getCurrentUser,
  login,
  logout,
  register,
  resendVerification,
  resetPassword,
  verifyEmail,
} from '../controllers/auth.controller.js';
import { requireAuth, requireVerifiedEmail } from '../middleware/auth.middleware.js';
import {
  authRateLimiter,
  otpResendRateLimiter,
  otpVerifyRateLimiter,
} from '../middleware/rateLimiter.js';

const router = Router();

router.post('/register', authRateLimiter, register);
router.post('/verify-email', otpVerifyRateLimiter, verifyEmail);
router.post('/resend-verification', otpResendRateLimiter, resendVerification);
router.post('/login', authRateLimiter, login);
router.post('/logout', requireAuth, logout);
router.post('/forgot-password', authRateLimiter, forgotPassword);
router.post('/reset-password', authRateLimiter, resetPassword);
router.get('/me', requireAuth, requireVerifiedEmail, getCurrentUser);

export default router;
