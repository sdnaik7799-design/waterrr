import { Router } from 'express';
import * as dashboardController from '../controllers/dashboardController';
import { requireAuth } from '../middleware/auth';

const router = Router();
router.get('/overview', requireAuth, dashboardController.getOverview);

export default router;
