import { Request, Response } from 'express';
import * as analyticsService from '../services/analyticsService';
import { asyncHandler } from '../utils/asyncHandler';

export const summary = asyncHandler(async (req: Request, res: Response) => {
  const range = req.query.range === 'weekly' ? 'weekly' : 'daily';
  const data = await analyticsService.getAnalyticsSummary(range);
  res.status(200).json({ success: true, data });
});

export const exportCsv = asyncHandler(async (req: Request, res: Response) => {
  const allowedTypes = ['tank', 'flow', 'leakage', 'motor', 'alerts'] as const;
  const rawType = String(req.query.type || 'tank');
  const type = allowedTypes.includes(rawType as (typeof allowedTypes)[number])
    ? (rawType as (typeof allowedTypes)[number])
    : 'tank';
  const range = req.query.range === 'weekly' ? 'weekly' : 'daily';

  const { filename, csv } = await analyticsService.exportAnalyticsCsv(type, range);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.status(200).send(csv);
});
