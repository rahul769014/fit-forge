import { Router } from 'express';
import {
  getDashboard,
  getMyMembership,
  regenerateQr,
} from '../controllers/membership.controller.js';
import {
  requireAuth,
  requireRole,
  requireVerifiedEmail,
} from '../middleware/auth.middleware.js';

const router = Router();

router.use(requireAuth, requireVerifiedEmail, requireRole('member'));

router.get('/dashboard', getDashboard);
router.get('/my-membership', getMyMembership);
router.post('/regenerate-qr', regenerateQr);

export default router;
