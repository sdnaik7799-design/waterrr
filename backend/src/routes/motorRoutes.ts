import { Router } from 'express';
import * as motorController from '../controllers/motorController';
import { requireAuth } from '../middleware/auth';

const router = Router();
router.get('/status', requireAuth, motorController.getStatus);
router.post('/start', requireAuth, motorController.start);
router.post('/stop', requireAuth, motorController.stop);
router.post('/reset', requireAuth, motorController.reset);

export default router;
