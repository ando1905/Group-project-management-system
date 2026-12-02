import cors from 'cors';
import express from 'express';
import { prisma } from './lib/prisma.js';
import { errorHandler } from './middleware/errorHandler.js';
import { analyticsRouter } from './routes/analytics.routes.js';
import { authRouter } from './routes/auth.routes.js';
import { calendarRouter } from './routes/calendar.routes.js';
import { milestoneRouter } from './routes/milestone.routes.js';
import { projectRouter } from './routes/project.routes.js';
import { reportRouter } from './routes/report.routes.js';
import { reviewRouter } from './routes/review.routes.js';
import { ruleRouter } from './routes/rule.routes.js';
import { taskRouter } from './routes/task.routes.js';

export const app = express();

app.use(cors());
app.use(express.json());

app.get('/api/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      status: 'ok',
      database: 'connected',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('[health] Database connection failed:', error);
    res.status(503).json({
      status: 'error',
      database: 'disconnected',
      timestamp: new Date().toISOString(),
    });
  }
});

app.use('/api', authRouter);
app.use('/api', projectRouter);
app.use('/api', ruleRouter);
app.use('/api', milestoneRouter);
app.use('/api', taskRouter);
app.use('/api', calendarRouter);
app.use('/api', reviewRouter);
app.use('/api', analyticsRouter);
app.use('/api', reportRouter);

app.use(errorHandler);
