import { Router } from 'express';
import * as contributionsController from '../controllers/contributions.controller';
import { requireAuth } from '../middleware/auth.middleware';
import asyncHandler from '../utils/asyncHandler';

const router: Router = Router();

router.use(requireAuth);
router.get('/me', asyncHandler(contributionsController.mine));
router.post('/:recordId/adjustments', asyncHandler(contributionsController.adjust));

export default router;
