import { Request, Response } from 'express';
import * as leakageService from '../services/leakageService';
import { asyncHandler } from '../utils/asyncHandler';

export const getStatus = asyncHandler(async (_req: Request, res: Response) => {
  const data = await leakageService.getLeakageStatus();
  res.status(200).json({ success: true, data });
});

export const getHistory = asyncHandler(async (req: Request, res: Response) => {
  const zone = typeof req.query.zone === 'string' ? req.query.zone : undefined;
  const limit = Number(req.query.limit) || 80;
  const data = await leakageService.getLeakageHistory(zone, limit);
  res.status(200).json({ success: true, data });
});
