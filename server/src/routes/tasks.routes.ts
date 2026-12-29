import { Router } from 'express';
import * as tasksController from '../controllers/tasks.controller';
import { requireAuth } from '../middleware/auth.middleware';
import { upload } from '../middleware/upload.middleware';
import asyncHandler from '../utils/asyncHandler';

const router: Router = Router();

router.use(requireAuth);

router.get('/', asyncHandler(tasksController.list));
router.get('/my', asyncHandler(tasksController.myTasks));
router.post('/', asyncHandler(tasksController.create));

router.get('/:id', asyncHandler(tasksController.getById));
router.patch('/:id', asyncHandler(tasksController.update));
router.patch('/:id/status', asyncHandler(tasksController.updateStatus));
router.delete('/:id', asyncHandler(tasksController.remove));

router.post(
  '/:id/submissions',
  upload.array('files', 5),
  asyncHandler(tasksController.submit),
);
router.post(
  '/:id/submissions/:submissionId/review',
  asyncHandler(tasksController.review),
);
router.post('/:id/comments', asyncHandler(tasksController.addComment));

export default router;
