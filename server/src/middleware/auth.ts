import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { AppError } from './errorHandler.js';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: 'LEADER' | 'MEMBER';
  jobTitle: string;
  avatarColor: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

interface JwtPayload {
  sub: string;
  role: 'LEADER' | 'MEMBER';
}

export function signToken(user: Pick<AuthUser, 'id' | 'role'>): string {
  return jwt.sign({ sub: user.id, role: user.role }, env.JWT_SECRET, {
    expiresIn: '7d',
  });
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError(401, 'UNAUTHORIZED', 'Vui lòng đăng nhập để tiếp tục');
    }

    const token = authHeader.slice('Bearer '.length).trim();
    const decoded = jwt.verify(token, env.JWT_SECRET) as JwtPayload;

    const user = await prisma.user.findUnique({
      where: { id: decoded.sub },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        jobTitle: true,
        avatarColor: true,
      },
    });

    if (!user) {
      throw new AppError(401, 'UNAUTHORIZED', 'Phiên đăng nhập không hợp lệ');
    }

    req.user = user;
    next();
  } catch (err) {
    if (err instanceof AppError) {
      next(err);
      return;
    }
    next(new AppError(401, 'UNAUTHORIZED', 'Token không hợp lệ hoặc đã hết hạn'));
  }
}
