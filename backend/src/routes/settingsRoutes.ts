import { Router } from 'express';
import { z } from 'zod';
import * as settingsController from '../controllers/settingsController';
import { requireAuth } from '../middleware/auth';
import { validateBody } from '../middleware/validate';

const router = Router();

const updateSettingsSchema = z.object({
  tankCapacityLiters: z.number().min(100).max(100000).optional(),
  lowLevelThresholdPct: z.number().min(5).max(80).optional(),
  highLevelThresholdPct: z.number().min(50).max(100).optional(),
  minFlowThresholdLpm: z.number().min(0.1).max(20).optional(),
  noFlowTimeoutSec: z.number().int().min(2).max(120).optional(),
  autoSafetyShutdown: z.boolean().optional(),
  autoStopOnFullTank: z.boolean().optional(),
  dataSourceMode: z.enum(['DEMO', 'HARDWARE']).optional(),
  simulationIntervalMs: z.number().int().min(1500).max(15000).optional(),
  simulationDefaultMode: z
    .enum([
      'NORMAL_FLOW',
      'NO_FLOW',
      'PIPE_LEAKAGE',
      'TANK_LEAKAGE',
      'LOW_TANK',
      'FULL_TANK',
      'MOTOR_FAILURE',
      'SYSTEM_RECOVERY',
    ])
    .optional(),
  adminName: z.string().min(2).max(80).optional(),
  notifications: z
    .object({
      soundEnabled: z.boolean().optional(),
      muted: z.boolean().optional(),
      volume: z.number().min(0).max(1).optional(),
      leakageSound: z.boolean().optional(),
      noFlowSound: z.boolean().optional(),
      lowTankSound: z.boolean().optional(),
      fullTankSound: z.boolean().optional(),
      motorShutdownSound: z.boolean().optional(),
      recoverySound: z.boolean().optional(),
      browserNotifications: z.boolean().optional(),
    })
    .optional(),
});

router.get('/', requireAuth, settingsController.getSettings);
router.put('/', requireAuth, validateBody(updateSettingsSchema), settingsController.updateSettings);

export default router;
