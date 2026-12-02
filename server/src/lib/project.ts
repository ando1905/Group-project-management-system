import { prisma } from './prisma.js';
import { AppError } from '../middleware/errorHandler.js';

export async function getDefaultProject() {
  const project = await prisma.project.findFirst({
    orderBy: { createdAt: 'asc' },
  });
  if (!project) {
    throw new AppError(404, 'PROJECT_NOT_FOUND', 'Chưa khởi tạo dự án mẫu');
  }
  return project;
}
