import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';

export const authRouter = Router();

const userPublicSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  jobTitle: true,
  avatarColor: true,
  createdAt: true,
};

const loginSchema = z.object({
  email: z.string().email('Email không hợp lệ'),
  password: z.string().min(1, 'Vui lòng nhập mật khẩu'),
});

const demoLoginSchema = z.object({
  userId: z.string().uuid('userId không hợp lệ'),
});

authRouter.get(
  '/auth/demo-users',
  asyncHandler(async (_req, res) => {
    const users = await prisma.user.findMany({
      select: userPublicSelect,
      orderBy: [{ role: 'asc' }, { name: 'asc' }],
    });
    res.json(users);
  })
);

authRouter.post(
  '/auth/login',
  asyncHandler(async (req, res) => {
    const { email, password } = loginSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (!user) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Email hoặc mật khẩu không đúng');
    }

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Email hoặc mật khẩu không đúng');
    }

    const token = signToken({ id: user.id, role: user.role });
    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        jobTitle: user.jobTitle,
        avatarColor: user.avatarColor,
      },
    });
  })
);

authRouter.post(
  '/auth/demo-login',
  asyncHandler(async (req, res) => {
    const { userId } = demoLoginSchema.parse(req.body);
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: userPublicSelect,
    });
    if (!user) {
      throw new AppError(404, 'USER_NOT_FOUND', 'Không tìm thấy tài khoản demo');
    }

    const token = signToken({ id: user.id, role: user.role });
    res.json({ token, user });
  })
);

authRouter.get(
  '/auth/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json({ user: req.user });
  })
);

authRouter.get(
  '/users',
  requireAuth,
  asyncHandler(async (_req, res) => {
    const users = await prisma.user.findMany({
      select: userPublicSelect,
      orderBy: [{ role: 'asc' }, { name: 'asc' }],
    });
    res.json(users);
  })
);
