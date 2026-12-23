import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { AppError } from '../utils/errors';

export interface AuthPayload {
  userId: string;
  email: string;
  role: string;
  name: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthPayload;
    }
  }
}

export function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookieToken = req.cookies?.aquasentinel_token;
  if (typeof cookieToken === 'string' && cookieToken.length > 0) {
    return cookieToken;
  }
  return null;
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const token = extractToken(req);
  if (!token) {
    next(new AppError('Authentication required. Please log in.', 401, 'UNAUTHORIZED'));
    return;
  }
  try {
    const decoded = jwt.verify(token, env.jwtSecret) as AuthPayload;
    req.user = decoded;
    next();
  } catch {
    next(new AppError('Session expired or invalid token. Please log in again.', 401, 'INVALID_TOKEN'));
  }
}

export function requireHardwareKey(req: Request, _res: Response, next: NextFunction) {
  const apiKey = req.headers['x-device-api-key'];
  if (!apiKey || typeof apiKey !== 'string' || apiKey !== env.hardwareApiKey) {
    next(new AppError('Invalid or missing device API key.', 401, 'INVALID_DEVICE_KEY'));
    return;
  }
  next();
}
