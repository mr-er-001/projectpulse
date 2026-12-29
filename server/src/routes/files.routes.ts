import { Router } from 'express';
import * as filesController from '../controllers/files.controller';
import { requireAuth } from '../middleware/auth.middleware';
import asyncHandler from '../utils/asyncHandler';

const router: Router = Router();

router.use(requireAuth);
router.get('/:attachmentId', asyncHandler(filesController.download));

export default router;
