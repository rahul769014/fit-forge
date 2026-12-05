import { Router } from 'express';
import {
  createOrder,
  getPaymentHistory,
  recordCancelOrFail,
  verifyPayment,
} from '../controllers/payment.controller.js';
import {
  requireAuth,
  requireRole,
  requireVerifiedEmail,
} from '../middleware/auth.middleware.js';

const router = Router();

router.use(requireAuth, requireVerifiedEmail, requireRole('member'));

router.post('/create-order', createOrder);
router.post('/verify', verifyPayment);
router.post('/cancel-or-fail', recordCancelOrFail);
router.get('/history', getPaymentHistory);

export default router;
