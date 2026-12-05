import { Router } from 'express';
import {
  approveCancellationRequest,
  getStaffCancellations,
  getVerificationHistory,
  rejectCancellationRequest,
  verifyQrByStaff,
} from '../controllers/staff.controller.js';
import {
  requireAuth,
  requireRole,
  requireVerifiedEmail,
} from '../middleware/auth.middleware.js';
import { uploadQrImageMiddleware } from '../middleware/upload.middleware.js';

const router = Router();

router.use(requireAuth, requireVerifiedEmail, requireRole('staff'));

router.post('/verify-qr', uploadQrImageMiddleware, verifyQrByStaff);
router.get('/verifications', getVerificationHistory);
router.get('/cancellations', getStaffCancellations);
router.patch('/cancellations/:id/approve', approveCancellationRequest);
router.patch('/cancellations/:id/reject', rejectCancellationRequest);

export default router;
