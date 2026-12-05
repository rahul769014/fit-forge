import { Router } from 'express';
import { getPlanBySlug, getPlans } from '../controllers/plan.controller.js';

const router = Router();

router.get('/', getPlans);
router.get('/:slug', getPlanBySlug);

export default router;
