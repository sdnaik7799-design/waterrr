import { Router } from 'express';
import { z } from 'zod';
import * as alertController from '../controllers/alertController';
import { requireAuth } from '../middleware/auth';
import { validateBody } from '../middleware/validate';

const router = Router();

const ackSchema = z.object({
  alertIds: z.array(z.string().min(1)).optional(),
});

router.get('/', requireAuth, alertController.list);
router.post('/acknowledge', requireAuth, validateBody(ackSchema), alertController.acknowledge);

export default router;
