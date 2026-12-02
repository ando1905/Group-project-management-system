import { Router } from 'express';
import { z } from 'zod';
import { PROJECT_PRESETS, type ProjectTypeKey } from '../config/presets.js';
import { prisma } from '../lib/prisma.js';
import { getDefaultProject } from '../lib/project.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { requireLeader } from '../middleware/rbac.js';
import { logActivity } from '../services/activity.service.js';

export const ruleRouter = Router();

const createRuleSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(2000).optional().default(''),
  category: z.enum(['DEADLINE', 'REVIEW', 'AI_TOOL', 'COMMUNICATION', 'GENERAL']).default('GENERAL'),
  severity: z.enum(['REQUIRED', 'RECOMMENDED']).default('RECOMMENDED'),
  isPinned: z.boolean().optional().default(false),
  isActive: z.boolean().optional().default(true),
});

const updateRuleSchema = createRuleSchema.partial();

const applyPresetSchema = z.object({
  projectType: z.enum(['SOFTWARE', 'RESEARCH', 'PRESENTATION', 'CUSTOM']).optional(),
});

ruleRouter.get(
  '/rules',
  requireAuth,
  asyncHandler(async (req, res) => {
    const project = await getDefaultProject(req);
    const [rules, totalMembers] = await Promise.all([
      prisma.projectRule.findMany({
        where: { projectId: project.id },
        include: {
          createdBy: { select: { id: true, name: true, avatarColor: true } },
          acknowledgements: {
            include: { user: { select: { id: true, name: true, avatarColor: true } } },
          },
        },
        orderBy: [{ isPinned: 'desc' }, { severity: 'asc' }, { createdAt: 'asc' }],
      }),
      prisma.projectMember.count({ where: { projectId: project.id } }),
    ]);

    const result = rules.map((r) => ({
      ...r,
      ackCount: r.acknowledgements.length,
      totalMembers,
      acknowledgedByMe: r.acknowledgements.some((a) => a.userId === req.user!.id),
    }));

    res.json(result);
  })
);

ruleRouter.post(
  '/rules',
  requireAuth,
  requireLeader,
  asyncHandler(async (req, res) => {
    const body = createRuleSchema.parse(req.body);
    const project = await getDefaultProject(req);

    const rule = await prisma.$transaction(async (tx) => {
      const created = await tx.projectRule.create({
        data: {
          projectId: project.id,
          createdById: req.user!.id,
          ...body,
        },
      });

      await logActivity(tx, {
        projectId: project.id,
        actorId: req.user!.id,
        entityType: 'RULE',
        entityId: created.id,
        action: 'RULE_CREATED',
        summary: `${req.user!.name} thêm nội quy nhóm: ${created.title}`,
        metadata: { category: created.category, severity: created.severity },
      });

      return created;
    });

    res.status(201).json(rule);
  })
);

ruleRouter.post(
  '/rules/apply-preset',
  requireAuth,
  requireLeader,
  asyncHandler(async (req, res) => {
    const body = applyPresetSchema.parse(req.body ?? {});
    const project = await getDefaultProject(req);
    const targetType: ProjectTypeKey = body.projectType ?? project.projectType;
    const preset = PROJECT_PRESETS[targetType];

    const existing = await prisma.projectRule.findMany({
      where: { projectId: project.id },
      select: { title: true },
    });
    const existingTitles = new Set(existing.map((r) => r.title.trim().toLowerCase()));

    const toInsert = preset.starterRules.filter(
      (sr) => !existingTitles.has(sr.title.trim().toLowerCase())
    );

    const createdRules = await prisma.$transaction(async (tx) => {
      const inserted = [];
      for (const sr of toInsert) {
        const created = await tx.projectRule.create({
          data: {
            projectId: project.id,
            createdById: req.user!.id,
            title: sr.title,
            description: sr.description,
            category: sr.category,
            severity: sr.severity,
            isPinned: sr.isPinned,
            isActive: true,
          },
        });
        inserted.push(created);
      }

      if (inserted.length > 0) {
        await logActivity(tx, {
          projectId: project.id,
          actorId: req.user!.id,
          entityType: 'PROJECT',
          entityId: project.id,
          action: 'RULE_CREATED',
          summary: `${req.user!.name} áp dụng ${inserted.length} nội quy mẫu (${preset.label})`,
          metadata: { projectType: targetType, addedCount: inserted.length },
        });
      }
      return inserted;
    });

    res.json({ addedCount: createdRules.length, rules: createdRules });
  })
);

ruleRouter.patch(
  '/rules/:id',
  requireAuth,
  requireLeader,
  asyncHandler(async (req, res) => {
    const body = updateRuleSchema.parse(req.body);
    const id = String(req.params.id);
    const project = await getDefaultProject(req);
    const existing = await prisma.projectRule.findFirst({
      where: { id, projectId: project.id },
    });
    if (!existing) {
      throw new AppError(404, 'RULE_NOT_FOUND', 'Không tìm thấy nội quy');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const rule = await tx.projectRule.update({
        where: { id },
        data: body,
      });
      await logActivity(tx, {
        projectId: existing.projectId,
        actorId: req.user!.id,
        entityType: 'RULE',
        entityId: rule.id,
        action: 'RULE_UPDATED',
        summary: `${req.user!.name} cập nhật nội quy: ${rule.title}`,
        metadata: body,
      });
      return rule;
    });

    res.json(updated);
  })
);

ruleRouter.delete(
  '/rules/:id',
  requireAuth,
  requireLeader,
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const project = await getDefaultProject(req);
    const existing = await prisma.projectRule.findFirst({
      where: { id, projectId: project.id },
    });
    if (!existing) {
      throw new AppError(404, 'RULE_NOT_FOUND', 'Không tìm thấy nội quy');
    }

    await prisma.projectRule.delete({ where: { id } });
    res.json({ deleted: true });
  })
);

ruleRouter.post(
  '/rules/:id/acknowledge',
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const project = await getDefaultProject(req);
    const rule = await prisma.projectRule.findFirst({
      where: { id, projectId: project.id },
    });
    if (!rule) {
      throw new AppError(404, 'RULE_NOT_FOUND', 'Không tìm thấy nội quy');
    }

    const result = await prisma.$transaction(async (tx) => {
      const already = await tx.ruleAcknowledgement.findUnique({
        where: { ruleId_userId: { ruleId: id, userId: req.user!.id } },
      });

      if (!already) {
        await tx.ruleAcknowledgement.create({
          data: { ruleId: id, userId: req.user!.id },
        });
        await logActivity(tx, {
          projectId: rule.projectId,
          actorId: req.user!.id,
          entityType: 'RULE',
          entityId: rule.id,
          action: 'RULE_ACKNOWLEDGED',
          summary: `${req.user!.name} đã đọc và đồng ý nội quy: ${rule.title}`,
        });
      }

      const [ackCount, totalMembers] = await Promise.all([
        tx.ruleAcknowledgement.count({ where: { ruleId: id } }),
        tx.projectMember.count({ where: { projectId: rule.projectId } }),
      ]);

      return { acknowledged: true, ackCount, totalMembers };
    });

    res.json(result);
  })
);
