import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { allowedCorsOrigins, env } from './config/env.js';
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

app.set('trust proxy', 1);
app.use(helmet());

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow non-browser / same-origin requests (health checks, curl, supertest)
      if (!origin) {
        callback(null, true);
        return;
      }
      if (allowedCorsOrigins.length === 0 && env.NODE_ENV !== 'production') {
        callback(null, true);
        return;
      }
      if (allowedCorsOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error(`CORS origin not allowed: ${origin}`));
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '1mb' }));

if (env.NODE_ENV !== 'test') {
  app.use(
    '/api',
    rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 300,
      standardHeaders: true,
      legacyHeaders: false,
      message: {
        error: {
          code: 'RATE_LIMITED',
          message: 'Quá nhiều yêu cầu từ địa chỉ này, vui lòng thử lại sau ít phút.',
        },
      },
    })
  );

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 25,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: {
        code: 'AUTH_RATE_LIMITED',
        message: 'Bạn đã thử đăng nhập/đăng ký quá nhiều lần. Vui lòng thử lại sau 15 phút.',
      },
    },
  });
  app.use('/api/auth/login', authLimiter);
  app.use('/api/auth/register', authLimiter);

  const aiReportLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 15,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: {
        code: 'AI_RATE_LIMITED',
        message: 'Bạn đã tạo báo cáo AI quá nhiều lần liên tiếp. Vui lòng thử lại sau ít phút.',
      },
    },
  });
  app.use('/api/projects/:id/ai-report', aiReportLimiter);
}

app.get('/api/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      status: 'ok',
      database: 'connected',
      demoMode: env.ENABLE_DEMO_MODE,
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
