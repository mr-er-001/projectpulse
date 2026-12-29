import { Router } from 'express';
import * as adminController from '../controllers/admin.controller';
import { requireAuth, requireAdmin } from '../middleware/auth.middleware';
import asyncHandler from '../utils/asyncHandler';

const router: Router = Router();

router.use(requireAuth);

router.get('/users', asyncHandler(adminController.listUsers));
router.post('/users', requireAdmin, asyncHandler(adminController.createUser));
router.patch('/users/:id', requireAdmin, asyncHandler(adminController.updateUser));

router.get('/departments', asyncHandler(adminController.listDepartments));
router.post('/departments', requireAdmin, asyncHandler(adminController.createDepartment));

router.get('/courses', asyncHandler(adminController.listCourses));
router.post('/courses', requireAdmin, asyncHandler(adminController.createCourse));

router.get('/sessions', asyncHandler(adminController.listSessions));
router.post('/sessions', requireAdmin, asyncHandler(adminController.createSession));

router.get('/activity', requireAdmin, asyncHandler(adminController.activity));

export default router;
