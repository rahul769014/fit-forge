import { Router } from 'express';
import { getMemberProfile, updateMemberProfile } from '../controllers/member.controller.js';
import {
  requireAuth,
  requireRole,
  requireVerifiedEmail,
} from '../middleware/auth.middleware.js';

const router = Router();

router.get('/profile', requireAuth, requireVerifiedEmail, requireRole('member'), getMemberProfile);
router.patch('/profile', requireAuth, requireVerifiedEmail, requireRole('member'), updateMemberProfile);
router.put('/profile', requireAuth, requireVerifiedEmail, requireRole('member'), updateMemberProfile);

export default router;
