import { Router } from 'express';
import * as projectsController from '../controllers/projects.controller';
import * as contributionsController from '../controllers/contributions.controller';
import * as peerEvaluationsController from '../controllers/peerEvaluations.controller';
import { requireAuth } from '../middleware/auth.middleware';
import asyncHandler from '../utils/asyncHandler';

const router: Router = Router();

router.use(requireAuth);

router.get('/', asyncHandler(projectsController.list));
router.post('/', asyncHandler(projectsController.create));

router.get('/:projectId/contributions', asyncHandler(contributionsController.listForProject));
router.post(
  '/:projectId/contributions/recalculate',
  asyncHandler(contributionsController.recalculateForProject),
);
router.get('/:projectId/peer-evaluations', asyncHandler(peerEvaluationsController.list));
router.post('/:projectId/peer-evaluations', asyncHandler(peerEvaluationsController.submit));
router.post('/:projectId/invitations', asyncHandler(projectsController.invite));

router.get('/:id', asyncHandler(projectsController.getById));
router.patch('/:id', asyncHandler(projectsController.update));
router.delete('/:id', asyncHandler(projectsController.remove));

export default router;
