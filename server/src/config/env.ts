import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

function int(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  port: int(process.env.SERVER_PORT || process.env.PORT, 5000),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  databaseUrl: process.env.DATABASE_URL || '',
  sessionSecret: process.env.SESSION_SECRET || 'dev-session-secret-change-in-production',
  csrfSecret: process.env.CSRF_SECRET || 'dev-csrf-secret-change-in-production',
  maxFileSize: int(process.env.MAX_FILE_SIZE, 10 * 1024 * 1024),
  uploadDir: process.env.UPLOAD_DIR || './storage/uploads',
  allowedFileTypes: (process.env.ALLOWED_FILE_TYPES || 'pdf,docx,xlsx,pptx,png,jpg,jpeg,zip')
    .split(',')
    .map((type) => type.trim().toLowerCase())
    .filter(Boolean),
  rateLimitWindowMs: int(process.env.RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000),
  rateLimitMaxRequests: int(process.env.RATE_LIMIT_MAX_REQUESTS, 100),
  fromEmail: process.env.FROM_EMAIL || 'noreply@projectpulse.edu',
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: int(process.env.SMTP_PORT, 587),
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
  },
};

export default env;
