import { Router } from 'express';
import { z } from 'zod';
import * as hardwareController from '../controllers/hardwareController';
import { requireAuth, requireHardwareKey } from '../middleware/auth';
import { validateBody } from '../middleware/validate';

const router = Router();

const telemetrySchema = z.object({
  deviceId: z.string().min(3).max(64),
  deviceName: z.string().min(2).max(100).optional(),
  deviceType: z.enum(['ESP32', 'ARDUINO_UNO']).optional(),
  firmwareVersion: z.string().max(40).optional(),
  ipAddress: z.string().max(45).optional(),
  rssiDbm: z.number().int().min(-120).max(0).optional(),
  tankLevelPercent: z.number().min(0).max(100),
  flowRateLpm: z.number().min(0).max(500),
  totalLiters: z.number().min(0).optional(),
  leakageSensors: z
    .object({
      pipe: z.union([z.boolean(), z.number().min(0).max(100)]).optional(),
      tankArea: z.union([z.boolean(), z.number().min(0).max(100)]).optional(),
      surrounding: z.union([z.boolean(), z.number().min(0).max(100)]).optional(),
    })
    .optional(),
  motorReportedState: z.enum(['ON', 'OFF', 'FAULT']).optional(),
});

router.get('/devices', requireAuth, hardwareController.listDevices);
router.post(
  '/telemetry',
  requireHardwareKey,
  validateBody(telemetrySchema),
  hardwareController.ingestTelemetry
);

export default router;
