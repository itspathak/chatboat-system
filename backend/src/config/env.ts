import dotenv from 'dotenv';
import path from 'node:path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

function str(key: string, fallback = ''): string {
  return process.env[key] ?? fallback;
}

function int(key: string, fallback: number): number {
  const value = Number(process.env[key]);
  return Number.isFinite(value) && process.env[key] !== undefined ? value : fallback;
}

function bool(key: string, fallback: boolean): boolean {
  const value = process.env[key];
  if (value === undefined) return fallback;
  return value === 'true' || value === '1';
}

export const env = {
  nodeEnv: str('NODE_ENV', 'development'),
  isProduction: str('NODE_ENV', 'development') === 'production',
  isTest: str('NODE_ENV', 'development') === 'test',
  port: int('PORT', 4000),

  databaseUrl: str('DATABASE_URL', 'mysql://chatbot:chatbot@localhost:3306/chatbot_saas'),

  jwtSecret: str('JWT_SECRET', 'dev-access-secret-change-me'),
  jwtRefreshSecret: str('JWT_REFRESH_SECRET', 'dev-refresh-secret-change-me'),
  accessTtl: str('JWT_ACCESS_TTL', '15m'),
  refreshTtlDays: int('JWT_REFRESH_TTL_DAYS', 7),
  cookieDomain: str('COOKIE_DOMAIN') || undefined,
  cookieSecure: bool('COOKIE_SECURE', str('NODE_ENV', 'development') === 'production'),

  appUrl: str('APP_URL', 'http://localhost:3000'),
  apiUrl: str('API_URL', 'http://localhost:4000/api/v1'),
  publicApiBaseUrl: str('PUBLIC_API_BASE_URL', str('API_URL', 'http://localhost:4000/api/v1')),
  widgetUrl: str('WIDGET_URL', 'http://localhost:4000/widget.js'),

  aiProvider: str('AI_PROVIDER', str('OPENAI_API_KEY') ? 'openai' : 'local'),
  geminiApiKey: str('GEMINI_API_KEY'),
  geminiChatModel: str('GEMINI_CHAT_MODEL', 'gemini-3.8-flash'),
  openaiApiKey: str('OPENAI_API_KEY'),
  openaiChatModel: str('OPENAI_CHAT_MODEL', 'gpt-4o-mini'),
  openaiEmbeddingModel: str('OPENAI_EMBEDDING_MODEL', 'text-embedding-3-small'),
  aiTimeoutMs: int('AI_TIMEOUT_MS', 30_000),
  aiMaxRetries: int('AI_MAX_RETRIES', 2),

  vectorProvider: str('VECTOR_PROVIDER', 'mysql-fulltext'),
  vectorEndpoint: str('VECTOR_ENDPOINT'),
  vectorCollection: str('VECTOR_COLLECTION', 'chatbot_knowledge'),
  vectorApiKey: str('VECTOR_API_KEY'),

  razorpayKeyId: str('RAZORPAY_KEY_ID'),
  razorpayKeySecret: str('RAZORPAY_KEY_SECRET'),
  razorpayWebhookSecret: str('RAZORPAY_WEBHOOK_SECRET'),
  gracePeriodDays: int('SUBSCRIPTION_GRACE_PERIOD_DAYS', 3),

  storageProvider: str('STORAGE_PROVIDER', 'local'),
  storageLocalDir: str('STORAGE_LOCAL_DIR', './storage'),
  storageBucket: str('STORAGE_BUCKET'),
  storageRegion: str('STORAGE_REGION', 'ap-south-1'),
  storageEndpoint: str('STORAGE_ENDPOINT') || undefined,
  storageAccessKey: str('STORAGE_ACCESS_KEY'),
  storageSecretKey: str('STORAGE_SECRET_KEY'),
  storagePublicBaseUrl: str('STORAGE_PUBLIC_BASE_URL') || undefined,

  mailProvider: str('MAIL_PROVIDER', 'console'),
  smtpHost: str('SMTP_HOST'),
  smtpPort: int('SMTP_PORT', 587),
  smtpUser: str('SMTP_USER'),
  smtpPassword: str('SMTP_PASSWORD'),
  mailFrom: str('MAIL_FROM', 'no-reply@example.com'),

  crawlerMaxPages: int('CRAWLER_MAX_PAGES', 50),
  crawlerMaxDepth: int('CRAWLER_MAX_DEPTH', 3),
  crawlerDelayMs: int('CRAWLER_REQUEST_DELAY_MS', 500),
  crawlerTimeoutMs: int('CRAWLER_TIMEOUT_MS', 15_000),
} as const;

export function assertProductionSecrets(): void {
  if (!env.isProduction) return;
  const problems: string[] = [];
  if (env.jwtSecret.length < 32 || env.jwtSecret.startsWith('dev-')) problems.push('JWT_SECRET');
  if (env.jwtRefreshSecret.length < 32 || env.jwtRefreshSecret.startsWith('dev-')) problems.push('JWT_REFRESH_SECRET');
  if (!env.databaseUrl) problems.push('DATABASE_URL');
  if (problems.length) {
    throw new Error(`Missing or insecure production configuration: ${problems.join(', ')}`);
  }
}
