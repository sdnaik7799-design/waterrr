import { Router } from 'express';
import * as flowController from '../controllers/flowController';
import { requireAuth } from '../middleware/auth';

const router = Router();
router.get('/current', requireAuth, flowController.getCurrent);
router.get('/history', requireAuth, flowController.getHistory);

export default router;
