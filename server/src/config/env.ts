import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const boolString = z
  .union([z.boolean(), z.string()])
  .transform((val) => {
    if (typeof val === 'boolean') return val;
    return val.toLowerCase() === 'true' || val === '1';
  });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  PORT: z.coerce.number().int().positive().default(4000),
  JWT_SECRET: z.string().min(8).default('dev-local-jwt-secret-change-me'),
  CORS_ORIGIN: z.string().optional().default(''),
  ENABLE_DEMO_MODE: boolString.optional().default(true),
  AI_API_KEY: z.string().optional().default(''),
  AI_MODEL: z.string().min(1).default('gemini-2.5-flash'),
});

export const env = envSchema.parse(process.env);

export const allowedCorsOrigins = env.CORS_ORIGIN.split(',')
  .map((s) => s.trim())
  .filter(Boolean);
