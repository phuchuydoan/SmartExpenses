// Thin client for the Gemini REST API. The API key never leaves the backend.
import { config } from '../config.js';
import { todayIn } from '../lib/dates.js';

/** True when both GEMINI_API_KEY and GEMINI_MODEL are set. */
export const geminiEnabled = () => Boolean(config.geminiApiKey && config.geminiModel);

/**
 * `reason` says why the call failed:
 * - 'quota_daily'  today's quota is used up; asking again today cannot work
 * - 'rate_limited' too many requests in a short time; it clears within about a minute
 * - 'unavailable'  anything else (network, timeout, bad answer, missing configuration)
 */
export class GeminiError extends Error {
  constructor(message, reason = 'unavailable') {
    super(message);
    this.reason = reason;
  }
}

/**
 * Gemini answers 429 both for "slow down for a minute" and for "nothing left today".
 * Only the quota id in the error details tells them apart, for example
 * GenerateRequestsPerDayPerProjectPerModel-FreeTier against ...PerMinute...
 */
export function quotaReason(bodyText) {
  let details;
  try {
    details = JSON.parse(bodyText)?.error?.details;
  } catch {
    // Not JSON: treated as the short-lived kind below.
  }
  const violations = (Array.isArray(details) ? details : []).flatMap((d) => d?.violations ?? []);
  return violations.some((v) => /per_?day|daily/i.test(`${v?.quotaId} ${v?.quotaMetric}`)) ? 'quota_daily' : 'rate_limited';
}

// Daily quotas reset at midnight Pacific time. Once Gemini reports that today's quota is
// used up, every further call would fail the same way, so none is made until that day ends.
// (Kept in memory: restarting the server clears it, e.g. after changing the key or the plan.)
const QUOTA_TIMEZONE = 'America/Los_Angeles';
let exhaustedOn = null;

export const geminiQuotaExhausted = (now = new Date()) => exhaustedOn === todayIn(QUOTA_TIMEZONE, now);

/**
 * Asks Gemini for a JSON answer that follows `schema` (Gemini responseSchema).
 * `contents` is either a string or an array of { role, text } turns.
 * A failed call is never repeated here: the caller decides what the user sees.
 */
export async function generateJson({ system, contents, schema, temperature = 0.4, timeoutMs = 25000 }) {
  if (!geminiEnabled()) throw new GeminiError('Gemini is not configured (GEMINI_API_KEY and GEMINI_MODEL)');
  if (geminiQuotaExhausted()) throw new GeminiError('Gemini daily quota is used up; not asking again until it resets', 'quota_daily');

  const turns = typeof contents === 'string' ? [{ role: 'user', text: contents }] : contents;
  const body = {
    systemInstruction: { parts: [{ text: system }] },
    contents: turns.map((t) => ({ role: t.role === 'model' ? 'model' : 'user', parts: [{ text: t.text }] })),
    generationConfig: {
      temperature,
      responseMimeType: 'application/json',
      responseSchema: schema,
      maxOutputTokens: 2048,
      // 2.5 Flash answers faster without extended thinking; the numbers are precomputed anyway.
      // thinkingBudget exists only on the 2.5 models: newer ones reject the request (400) if it is sent.
      ...(/^gemini-2\.5-flash/.test(config.geminiModel) ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
    },
  };

  let response;
  try {
    response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.geminiModel)}:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': config.geminiApiKey },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      },
    );
  } catch (err) {
    throw new GeminiError(`Could not reach Gemini: ${err.message}`);
  }

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    const message = `Gemini responded with ${response.status}: ${detail.slice(0, 300)}`;
    if (response.status !== 429) throw new GeminiError(message);
    const reason = quotaReason(detail);
    if (reason === 'quota_daily') {
      exhaustedOn = todayIn(QUOTA_TIMEZONE);
      console.warn('Gemini daily quota is used up. No more Gemini calls until midnight Pacific time; AI features use their fallbacks until then.');
    }
    throw new GeminiError(message, reason);
  }
  const data = await response.json();
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('');
  if (!text) throw new GeminiError('Gemini returned an empty answer');
  try {
    return JSON.parse(text);
  } catch {
    throw new GeminiError('Gemini returned invalid JSON');
  }
}
