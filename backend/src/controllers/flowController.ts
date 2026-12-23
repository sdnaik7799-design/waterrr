import { Request, Response } from 'express';
import * as flowService from '../services/flowService';
import { asyncHandler } from '../utils/asyncHandler';

export const getCurrent = asyncHandler(async (_req: Request, res: Response) => {
  const data = await flowService.getCurrentFlow();
  res.status(200).json({ success: true, data });
});

export const getHistory = asyncHandler(async (req: Request, res: Response) => {
  const limit = Number(req.query.limit) || 60;
  const hours = req.query.hours ? Number(req.query.hours) : undefined;
  const data = await flowService.getFlowHistory(limit, hours);
  res.status(200).json({ success: true, data });
});
