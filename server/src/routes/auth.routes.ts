import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { getDefaultProject, getProjectMemberUsers } from '../lib/project.js';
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

const AVATAR_PALETTE = ['#4F46E5', '#0EA5E9', '#10B981', '#F59E0B', '#EC4899', '#8B5CF6'];

const loginSchema = z.object({
  email: z.string().email('Email không hợp lệ'),
  password: z.string().min(1, 'Vui lòng nhập mật khẩu'),
});

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Họ tên tối thiểu 2 ký tự').max(120),
  email: z.string().trim().email('Email không hợp lệ').max(255),
  password: z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự').max(100),
  jobTitle: z.string().trim().max(80).optional().default('Thành viên'),
});

const demoLoginSchema = z.object({
  userId: z.string().uuid('userId không hợp lệ'),
});

const updateProfileSchema = z.object({
  name: z.string().trim().min(2, 'Họ tên tối thiểu 2 ký tự').max(120).optional(),
  jobTitle: z.string().trim().min(1).max(80).optional(),
  avatarColor: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, 'Màu avatar phải đúng định dạng hex (#RRGGBB)')
    .optional(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Vui lòng nhập mật khẩu hiện tại'),
  newPassword: z.string().min(6, 'Mật khẩu mới tối thiểu 6 ký tự').max(100),
});

authRouter.get(
  '/auth/config',
  asyncHandler(async (_req, res) => {
    res.json({
      enableDemoMode: env.ENABLE_DEMO_MODE,
    });
  })
);

authRouter.get(
  '/auth/demo-users',
  asyncHandler(async (_req, res) => {
    if (!env.ENABLE_DEMO_MODE) {
      throw new AppError(403, 'DEMO_MODE_DISABLED', 'Chế độ tài khoản demo đã được tắt trên môi trường này');
    }
    const users = await prisma.user.findMany({
      select: userPublicSelect,
      orderBy: [{ role: 'asc' }, { name: 'asc' }],
    });
    res.json(users);
  })
);

authRouter.post(
  '/auth/register',
  asyncHandler(async (req, res) => {
    const body = registerSchema.parse(req.body);
    const normalizedEmail = body.email.toLowerCase();

    const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) {
      throw new AppError(409, 'EMAIL_EXISTS', 'Email này đã được đăng ký');
    }

    const passwordHash = await bcrypt.hash(body.password, 10);
    const userCount = await prisma.user.count();
    const avatarColor = AVATAR_PALETTE[userCount % AVATAR_PALETTE.length];

    const user = await prisma.user.create({
      data: {
        name: body.name,
        email: normalizedEmail,
        passwordHash,
        role: 'MEMBER',
        jobTitle: body.jobTitle || 'Thành viên',
        avatarColor,
      },
      select: userPublicSelect,
    });

    const token = signToken({ id: user.id, role: user.role });
    res.status(201).json({ token, user });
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
    if (!env.ENABLE_DEMO_MODE) {
      throw new AppError(403, 'DEMO_MODE_DISABLED', 'Chế độ đăng nhập nhanh demo đã bị tắt');
    }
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

authRouter.patch(
  '/auth/profile',
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = updateProfileSchema.parse(req.body);
    const updated = await prisma.user.update({
      where: { id: req.user!.id },
      data: {
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.jobTitle !== undefined ? { jobTitle: body.jobTitle } : {}),
        ...(body.avatarColor !== undefined ? { avatarColor: body.avatarColor } : {}),
      },
      select: userPublicSelect,
    });

    res.json({
      user: {
        ...updated,
        role: req.user!.role,
      },
    });
  })
);

authRouter.patch(
  '/auth/password',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = changePasswordSchema.parse(req.body);
    const dbUser = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!dbUser) {
      throw new AppError(404, 'USER_NOT_FOUND', 'Không tìm thấy tài khoản');
    }

    const ok = await bcrypt.compare(currentPassword, dbUser.passwordHash);
    if (!ok) {
      throw new AppError(400, 'INVALID_PASSWORD', 'Mật khẩu hiện tại không đúng');
    }

    const nextHash = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id: dbUser.id },
      data: { passwordHash: nextHash },
    });

    res.json({ updated: true });
  })
);

authRouter.get(
  '/users',
  requireAuth,
  asyncHandler(async (req, res) => {
    const project = await getDefaultProject(req);
    const members = await getProjectMemberUsers(project.id);
    res.json(members);
  })
);
