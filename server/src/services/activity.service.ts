import type { Prisma, PrismaClient } from '@prisma/client';

type DbClient = PrismaClient | Prisma.TransactionClient;

export interface LogActivityInput {
  projectId: string;
  actorId: string | null;
  entityType: string;
  entityId: string;
  action: string;
  summary: string;
  metadata?: Prisma.InputJsonValue;
}

export async function logActivity(tx: DbClient, input: LogActivityInput) {
  return tx.activityLog.create({
    data: {
      projectId: input.projectId,
      actorId: input.actorId,
      entityType: input.entityType,
      entityId: input.entityId,
      action: input.action,
      summary: input.summary,
      metadata: input.metadata ?? {},
    },
  });
}
