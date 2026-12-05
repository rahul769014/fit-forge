import { Router } from 'express';
import {
  createCancellationRequest,
  getMyCancellationRequests,
  withdrawCancellationRequest,
} from '../controllers/cancellation.controller.js';
import {
  requireAuth,
  requireRole,
  requireVerifiedEmail,
} from '../middleware/auth.middleware.js';

const router = Router();

router.use(requireAuth, requireVerifiedEmail, requireRole('member'));

router.post('/', createCancellationRequest);
router.get('/my-requests', getMyCancellationRequests);
router.patch('/:id/withdraw', withdrawCancellationRequest);

export default router;
