import { Router } from 'express';
import * as analyticsController from '../controllers/analyticsController';
import { requireAuth } from '../middleware/auth';

const router = Router();
router.get('/summary', requireAuth, analyticsController.summary);
router.get('/export', requireAuth, analyticsController.exportCsv);

export default router;
