import { Router } from 'express';
import { z } from 'zod';
import * as simulationController from '../controllers/simulationController';
import { requireAuth } from '../middleware/auth';
import { validateBody } from '../middleware/validate';

const router = Router();

const scenarioEnum = z.enum([
  'NORMAL_FLOW',
  'NO_FLOW',
  'PIPE_LEAKAGE',
  'TANK_LEAKAGE',
  'LOW_TANK',
  'FULL_TANK',
  'MOTOR_FAILURE',
  'SYSTEM_RECOVERY',
]);

router.get('/status', requireAuth, simulationController.getStatus);
router.post(
  '/start',
  requireAuth,
  validateBody(z.object({ scenario: scenarioEnum.optional() })),
  simulationController.start
);
router.post('/stop', requireAuth, simulationController.stop);
router.post(
  '/scenario',
  requireAuth,
  validateBody(z.object({ scenario: scenarioEnum })),
  simulationController.setScenario
);

export default router;
