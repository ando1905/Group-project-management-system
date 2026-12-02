import crypto from 'node:crypto';
import type { Request } from 'express';
import { prisma } from './prisma.js';
import { AppError } from '../middleware/errorHandler.js';

export function generateInviteCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(8);
  let code = '';
  for (let i = 0; i < 8; i += 1) {
    code += alphabet[bytes[i] % alphabet.length];
  }
  return code;
}

export function extractInviteCode(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';

  // Support full URLs like https://domain.app/join/ABC12345 or /join/ABC12345?foo=bar
  const match = trimmed.match(/\/join\/([A-Za-z0-9_-]+)/i);
  if (match && match[1]) {
    return match[1].toUpperCase();
  }

  return trimmed.replace(/[^A-Za-z0-9_-]/g, '').toUpperCase();
}

export async function getDefaultProject(req?: Request) {
  const requestedProjectId =
    req?.projectId ??
    (typeof req?.headers['x-project-id'] === 'string' && req.headers['x-project-id'].trim()
      ? req.headers['x-project-id'].trim()
      : undefined);

  if (requestedProjectId) {
    const project = await prisma.project.findUnique({
      where: { id: requestedProjectId },
    });
    if (!project) {
      throw new AppError(404, 'PROJECT_NOT_FOUND', 'Không tìm thấy dự án');
    }
    return project;
  }

  if (req?.user) {
    const firstMembership = await prisma.projectMember.findFirst({
      where: { userId: req.user.id },
      include: { project: true },
      orderBy: { joinedAt: 'asc' },
    });
    if (firstMembership) {
      return firstMembership.project;
    }
  }

  const project = await prisma.project.findFirst({
    orderBy: { createdAt: 'asc' },
  });
  if (!project) {
    throw new AppError(404, 'PROJECT_NOT_FOUND', 'Chưa có dự án nào');
  }
  return project;
}

export async function getProjectMemberUsers(projectId: string) {
  const memberships = await prisma.projectMember.findMany({
    where: { projectId },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          jobTitle: true,
          avatarColor: true,
          createdAt: true,
        },
      },
    },
    orderBy: [{ role: 'asc' }, { joinedAt: 'asc' }],
  });

  return memberships.map((m) => ({
    ...m.user,
    role: m.role,
  }));
}
