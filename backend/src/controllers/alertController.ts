import { Request, Response } from 'express';
import * as alertService from '../services/alertService';
import { asyncHandler } from '../utils/asyncHandler';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const active =
    req.query.active === 'true' ? true : req.query.active === 'false' ? false : undefined;
  const acknowledged =
    req.query.acknowledged === 'true'
      ? true
      : req.query.acknowledged === 'false'
        ? false
        : undefined;
  const severity = typeof req.query.severity === 'string' ? req.query.severity : undefined;
  const type = typeof req.query.type === 'string' ? req.query.type : undefined;
  const limit = req.query.limit ? Number(req.query.limit) : 100;

  const data = await alertService.listAlerts({ active, acknowledged, severity, type, limit });
  res.status(200).json({ success: true, data });
});

export const acknowledge = asyncHandler(async (req: Request, res: Response) => {
  const { alertIds } = req.body as { alertIds?: string[] };
  const data = await alertService.acknowledgeAlerts(req.user!.userId, alertIds);
  res.status(200).json({ success: true, data });
});
