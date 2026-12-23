import { Request, Response } from 'express';
import { env } from '../config/env';
import * as authService from '../services/authService';
import { asyncHandler } from '../utils/asyncHandler';

export const login = asyncHandler(async (req: Request, res: Response) => {
  const { email, password } = req.body as { email: string; password: string };
  const result = await authService.loginUser(email, password);

  res.cookie('aquasentinel_token', result.token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.cookieSecure,
    maxAge: 24 * 60 * 60 * 1000,
  });

  res.status(200).json({ success: true, data: result });
});

export const logout = asyncHandler(async (_req: Request, res: Response) => {
  res.clearCookie('aquasentinel_token', {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.cookieSecure,
  });
  res.status(200).json({ success: true, message: 'Logged out successfully.' });
});

export const me = asyncHandler(async (req: Request, res: Response) => {
  const data = await authService.getCurrentUserProfile(req.user!.userId);
  res.status(200).json({ success: true, data });
});
