import { Request, Response } from 'express';
import * as motorService from '../services/motorService';
import { asyncHandler } from '../utils/asyncHandler';

export const getStatus = asyncHandler(async (_req: Request, res: Response) => {
  const [status, history] = await Promise.all([
    motorService.getMotorStatus(),
    motorService.getMotorHistory(30),
  ]);
  res.status(200).json({ success: true, data: { status, history } });
});

export const start = asyncHandler(async (req: Request, res: Response) => {
  const data = await motorService.startMotorCommand(req.user!.userId);
  res.status(200).json({ success: true, data });
});

export const stop = asyncHandler(async (req: Request, res: Response) => {
  const data = await motorService.stopMotorCommand(req.user!.userId);
  res.status(200).json({ success: true, data });
});

export const reset = asyncHandler(async (req: Request, res: Response) => {
  const data = await motorService.resetMotorCommand(req.user!.userId);
  res.status(200).json({ success: true, data });
});
