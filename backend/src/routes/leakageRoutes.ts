import { Router } from 'express';
import * as leakageController from '../controllers/leakageController';
import { requireAuth } from '../middleware/auth';

const router = Router();
router.get('/status', requireAuth, leakageController.getStatus);
router.get('/history', requireAuth, leakageController.getHistory);

export default router;
