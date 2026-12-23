import 'dotenv/config';

const required = (name) => {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable ${name}`);
  return value;
};

// The value shipped in .env.example. It is public, so it must never sign real sessions.
const EXAMPLE_JWT_SECRET = 'change-me-to-a-long-random-string';
export const JWT_SECRET_HELP = `Generate one with:  node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`;

/** Why a secret is not safe for signing sessions, or null when it is fine. */
export function jwtSecretProblem(secret) {
  if (secret === EXAMPLE_JWT_SECRET) return 'JWT_SECRET is still the example value from .env.example';
  if (secret.length < 32) return 'JWT_SECRET is shorter than 32 characters';
  return null;
}

const jwtSecret = required('JWT_SECRET');
const jwtSecretWarning = jwtSecretProblem(jwtSecret);
// Anyone who knows or can guess the secret can sign in as any user, so production refuses to start.
// Development only warns (see index.js), so a fresh checkout still runs.
if (jwtSecretWarning && process.env.NODE_ENV === 'production') {
  throw new Error(`${jwtSecretWarning}. ${JWT_SECRET_HELP}`);
}

/** AI_DAILY_MESSAGE_LIMIT: chat messages per user per day. 0 means no limit; 20 when it is not set. */
export function aiDailyMessageLimit(raw) {
  const value = (raw ?? '').trim();
  if (value === '') return 20;
  if (!/^\d+$/.test(value)) throw new Error(`AI_DAILY_MESSAGE_LIMIT must be a whole number (0 = no limit), but it is "${raw}"`);
  return Number(value);
}

export const config = {
  port: Number(process.env.PORT || 4000),
  clientOrigin: (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim()),
  jwtSecret,
  jwtSecretWarning,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  // No default here on purpose: the model name lives in .env, and the AI stays off until it is set.
  geminiModel: (process.env.GEMINI_MODEL || '').trim(),
  aiDailyMessageLimit: aiDailyMessageLimit(process.env.AI_DAILY_MESSAGE_LIMIT),
};
