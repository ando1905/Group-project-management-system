import { Router } from 'express';
import { z } from 'zod';
import { PROJECT_PRESETS, type ProjectTypeKey } from '../config/presets.js';
import { prisma } from '../lib/prisma.js';
import { getDefaultProject } from '../lib/project.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { requireLeader } from '../middleware/rbac.js';
import { logActivity } from '../services/activity.service.js';

export const projectRouter = Router();

const kanbanLabelsSchema = z.object({
  BACKLOG: z.string().min(1).max(60),
  TODO: z.string().min(1).max(60),
  IN_PROGRESS: z.string().min(1).max(60),
  IN_REVIEW: z.string().min(1).max(60),
  DONE: z.string().min(1).max(60),
});

const recommendedToolSchema = z.object({
  name: z.string().min(1).max(120),
  category: z.enum(['AI', 'DEV', 'DESIGN', 'RESEARCH', 'OTHER']),
});

const updateProjectSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().max(2000).optional(),
  projectType: z.enum(['SOFTWARE', 'RESEARCH', 'PRESENTATION', 'CUSTOM']).optional(),
  kanbanLabels: kanbanLabelsSchema.optional(),
  recommendedTools: z.array(recommendedToolSchema).optional(),
  aiContextNote: z.string().max(1000).optional(),
  reminderLeadDays: z.number().int().min(1).max(30).optional(),
});

projectRouter.get(
  '/project',
  requireAuth,
  asyncHandler(async (_req, res) => {
    const project = await getDefaultProject();
    res.json(project);
  })
);

projectRouter.get(
  '/project/presets',
  requireAuth,
  asyncHandler(async (_req, res) => {
    res.json(Object.values(PROJECT_PRESETS));
  })
);

projectRouter.patch(
  '/project',
  requireAuth,
  requireLeader,
  asyncHandler(async (req, res) => {
    const body = updateProjectSchema.parse(req.body);
    const current = await getDefaultProject();

    const nextType: ProjectTypeKey = body.projectType ?? current.projectType;
    const preset = PROJECT_PRESETS[nextType];

    // If switching to a non-CUSTOM preset without explicit overrides, apply preset defaults
    const switchingPreset = body.projectType && body.projectType !== current.projectType;
    const nextKanbanLabels =
      body.kanbanLabels ??
      (switchingPreset && nextType !== 'CUSTOM' ? preset.kanbanLabels : (current.kanbanLabels as object));
    const nextRecommendedTools =
      body.recommendedTools ??
      (switchingPreset && nextType !== 'CUSTOM'
        ? preset.recommendedTools
        : (current.recommendedTools as object[]));
    const nextAiContextNote =
      body.aiContextNote ??
      (switchingPreset && nextType !== 'CUSTOM' ? preset.aiContextNote : current.aiContextNote);

    const updated = await prisma.$transaction(async (tx) => {
      const proj = await tx.project.update({
        where: { id: current.id },
        data: {
          name: body.name ?? current.name,
          description: body.description ?? current.description,
          projectType: nextType,
          kanbanLabels: nextKanbanLabels,
          recommendedTools: nextRecommendedTools,
          aiContextNote: nextAiContextNote,
          reminderLeadDays: body.reminderLeadDays ?? current.reminderLeadDays,
        },
      });

      await logActivity(tx, {
        projectId: proj.id,
        actorId: req.user!.id,
        entityType: 'PROJECT',
        entityId: proj.id,
        action: 'PROJECT_PRESET_UPDATED',
        summary: `${req.user!.name} cập nhật cài đặt dự án (${preset.label})`,
        metadata: {
          fromType: current.projectType,
          toType: nextType,
          reminderLeadDays: proj.reminderLeadDays,
        },
      });

      return proj;
    });

    res.json(updated);
  })
);
