import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { getDefaultProject } from '../lib/project.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { logActivity } from '../services/activity.service.js';
import {
  buildReviewScopeKey,
  exportReviewsMarkdown,
  getReviewsPayload,
} from '../services/review.service.js';

export const reviewRouter = Router();

const upsertReviewSchema = z.object({
  milestoneId: z.string().uuid().nullable().optional(),
  reviewType: z.enum(['SELF', 'LEADER_TO_MEMBER', 'MEMBER_TO_LEADER']),
  targetUserId: z.string().uuid(),
  score: z.number().min(0).max(10),
  progressRating: z.enum(['EXCEEDED', 'ON_TRACK', 'SLIGHTLY_BEHIND', 'AT_RISK']),
  comment: z.string().max(2000).optional().default(''),
  isAnonymous: z.boolean().optional().default(false),
});

reviewRouter.get(
  '/reviews',
  requireAuth,
  asyncHandler(async (req, res) => {
    const project = await getDefaultProject(req);
    const milestoneId =
      typeof req.query.milestoneId === 'string' && req.query.milestoneId
        ? req.query.milestoneId
        : undefined;

    const payload = await getReviewsPayload(project.id, req.user!, milestoneId);
    res.json(payload);
  })
);

reviewRouter.put(
  '/reviews',
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = upsertReviewSchema.parse(req.body);
    const project = await getDefaultProject(req);
    const user = req.user!;

    // Strict RBAC & flow validation
    if (body.reviewType === 'SELF' && body.targetUserId !== user.id) {
      throw new AppError(403, 'FORBIDDEN', 'Bạn chỉ có thể tự đánh giá chính mình');
    }
    if (body.reviewType === 'LEADER_TO_MEMBER' && user.role !== 'LEADER') {
      throw new AppError(403, 'FORBIDDEN', 'Chỉ Nhóm trưởng mới có quyền chấm điểm thành viên');
    }
    if (body.reviewType === 'MEMBER_TO_LEADER' && user.role !== 'MEMBER') {
      throw new AppError(403, 'FORBIDDEN', 'Chỉ Thành viên mới gửi đánh giá cho Nhóm trưởng');
    }

    const targetMembership = await prisma.projectMember.findUnique({
      where: {
        projectId_userId: { projectId: project.id, userId: body.targetUserId },
      },
      include: { user: true },
    });
    if (!targetMembership) {
      throw new AppError(404, 'USER_NOT_FOUND', 'Người được đánh giá không thuộc dự án này');
    }
    const targetUser = targetMembership.user;
    if (body.reviewType === 'MEMBER_TO_LEADER' && targetMembership.role !== 'LEADER') {
      throw new AppError(400, 'INVALID_TARGET', 'Đối tượng nhận góp ý phải là Nhóm trưởng của dự án');
    }

    const isAnonymous = body.reviewType === 'MEMBER_TO_LEADER' ? body.isAnonymous : false;
    const scopeKey = buildReviewScopeKey(body.milestoneId);

    const saved = await prisma.$transaction(async (tx) => {
      const review = await tx.teamReview.upsert({
        where: {
          projectId_scopeKey_reviewType_reviewerId_targetUserId: {
            projectId: project.id,
            scopeKey,
            reviewType: body.reviewType,
            reviewerId: user.id,
            targetUserId: body.targetUserId,
          },
        },
        update: {
          score: body.score,
          progressRating: body.progressRating,
          comment: body.comment,
          isAnonymous,
        },
        create: {
          projectId: project.id,
          milestoneId: body.milestoneId ?? null,
          scopeKey,
          reviewType: body.reviewType,
          reviewerId: user.id,
          targetUserId: body.targetUserId,
          score: body.score,
          progressRating: body.progressRating,
          comment: body.comment,
          isAnonymous,
        },
      });

      // Preserve strict anonymity in ActivityLog!
      const summary = isAnonymous
        ? 'Có một đánh giá ẩn danh mới gửi tới Nhóm trưởng'
        : body.reviewType === 'SELF'
          ? `${user.name} đã cập nhật tự đánh giá tiến độ`
          : body.reviewType === 'LEADER_TO_MEMBER'
            ? `${user.name} đã chấm điểm & nhận xét cho ${targetUser.name}`
            : `${user.name} đã gửi nhận xét cho Nhóm trưởng`;

      await logActivity(tx, {
        projectId: project.id,
        actorId: isAnonymous ? null : user.id,
        entityType: 'REVIEW',
        entityId: review.id,
        action: 'REVIEW_SUBMITTED',
        summary,
        metadata: {
          reviewType: body.reviewType,
          scopeKey,
          anonymous: isAnonymous,
        },
      });

      return review;
    });

    res.json({ ...saved, score: Number(saved.score) });
  })
);

reviewRouter.get(
  '/reviews/export',
  requireAuth,
  asyncHandler(async (req, res) => {
    const project = await getDefaultProject(req);
    const milestoneId =
      typeof req.query.milestoneId === 'string' && req.query.milestoneId
        ? req.query.milestoneId
        : undefined;

    const exported = await exportReviewsMarkdown(project.id, req.user!, milestoneId);
    res.json(exported);
  })
);
