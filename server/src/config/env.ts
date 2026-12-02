import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  PORT: z.coerce.number().int().positive().default(4000),
  JWT_SECRET: z.string().min(8).default('dev-local-jwt-secret-change-me'),
  AI_API_KEY: z.string().optional().default(''),
  AI_MODEL: z.string().min(1).default('gemini-2.5-flash'),
});

export const env = envSchema.parse(process.env);
