import { Request, Response } from 'express';
import * as hardwareService from '../hardware/hardwareService';
import { asyncHandler } from '../utils/asyncHandler';

export const listDevices = asyncHandler(async (_req: Request, res: Response) => {
  const devices = await hardwareService.getHardwareDevices();
  res.status(200).json({ success: true, data: devices });
});

export const ingestTelemetry = asyncHandler(async (req: Request, res: Response) => {
  const result = await hardwareService.ingestHardwareTelemetry(req.body);
  res.status(202).json({ success: true, data: result });
});
