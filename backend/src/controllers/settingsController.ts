import { Request, Response } from 'express';
import * as settingsService from '../services/settingsService';
import { asyncHandler } from '../utils/asyncHandler';

export const getSettings = asyncHandler(async (req: Request, res: Response) => {
  const data = await settingsService.getCombinedSettings(req.user!.userId);
  res.status(200).json({ success: true, data });
});

export const updateSettings = asyncHandler(async (req: Request, res: Response) => {
  const data = await settingsService.updateCombinedSettings(req.user!.userId, req.body);
  res.status(200).json({ success: true, data });
});
