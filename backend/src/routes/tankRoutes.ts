import { Router } from 'express';
import * as tankController from '../controllers/tankController';
import { requireAuth } from '../middleware/auth';

const router = Router();
router.get('/current', requireAuth, tankController.getCurrent);
router.get('/history', requireAuth, tankController.getHistory);

export default router;
