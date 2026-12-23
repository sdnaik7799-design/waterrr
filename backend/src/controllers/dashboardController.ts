import { Request, Response } from 'express';
import * as dashboardService from '../services/dashboardService';
import { asyncHandler } from '../utils/asyncHandler';

export const getOverview = asyncHandler(async (_req: Request, res: Response) => {
  const data = await dashboardService.getDashboardOverview();
  res.status(200).json({ success: true, data });
});
