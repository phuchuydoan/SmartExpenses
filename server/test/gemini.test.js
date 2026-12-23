import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.JWT_SECRET ??= 'test';
// Set before config.js loads so a real key in .env is never used; fetch is replaced below anyway.
process.env.GEMINI_API_KEY = 'test-key';
process.env.GEMINI_MODEL = 'gemini-3.5-flash-lite';
const { config } = await import('../src/config.js');
const { generateJson, geminiEnabled, geminiQuotaExhausted, quotaReason, GeminiError } = await import('../src/services/gemini.js');

// The shape Gemini documents for a 429 (RESOURCE_EXHAUSTED).
const quota429 = (quotaId) =>
  JSON.stringify({
    error: {
      code: 429,
      message: 'You exceeded your current quota, please check your plan and billing details.',
      status: 'RESOURCE_EXHAUSTED',
      details: [
        { '@type': 'type.googleapis.com/google.rpc.QuotaFailure', violations: [{ quotaMetric: 'generativelanguage.googleapis.com/generate_content_free_tier_requests', quotaId }] },
        { '@type': 'type.googleapis.com/google.rpc.RetryInfo', retryDelay: '39s' },
      ],
    },
  });
const PER_DAY = quota429('GenerateRequestsPerDayPerProjectPerModel-FreeTier');
const PER_MINUTE = quota429('GenerateRequestsPerMinutePerProjectPerModel-FreeTier');
const answer = (value) => JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(value) }] } }] });

// Stands in for Gemini: answers each call with the next queued response and records what was sent.
const calls = [];
const queue = [];
globalThis.fetch = async (url, init) => {
  calls.push({ url: String(url), body: JSON.parse(init.body) });
  const [status, body] = queue.shift() ?? [500, 'no response queued'];
  return new Response(body, { status });
};
const ask = () => generateJson({ system: 's', contents: 'hi', schema: { type: 'OBJECT' } });
const failure = async () => {
  try {
    await ask();
  } catch (err) {
    return err;
  }
  return assert.fail('expected the call to fail');
};

test('quotaReason tells a used-up day from a busy minute', () => {
  assert.equal(quotaReason(PER_DAY), 'quota_daily');
  assert.equal(quotaReason(PER_MINUTE), 'rate_limited');
  // Anything unrecognised is treated as temporary, never as "the whole day is gone".
  assert.equal(quotaReason('{"error":{"code":429,"status":"RESOURCE_EXHAUSTED"}}'), 'rate_limited');
  assert.equal(quotaReason('<html>Too Many Requests</html>'), 'rate_limited');
  assert.equal(quotaReason(''), 'rate_limited');
});

test('the model comes from GEMINI_MODEL, and thinkingBudget is only sent to 2.5 models', async () => {
  queue.push([200, answer({ ok: true })]);
  assert.deepEqual(await ask(), { ok: true });
  assert.match(calls.at(-1).url, /\/models\/gemini-3\.5-flash-lite:generateContent$/);
  assert.equal(calls.at(-1).body.generationConfig.thinkingConfig, undefined);

  config.geminiModel = 'gemini-2.5-flash';
  queue.push([200, answer({ ok: true })]);
  await ask();
  assert.match(calls.at(-1).url, /\/models\/gemini-2\.5-flash:generateContent$/);
  assert.deepEqual(calls.at(-1).body.generationConfig.thinkingConfig, { thinkingBudget: 0 });
  config.geminiModel = 'gemini-3.5-flash-lite';
});

test('without a model name the AI is off and nothing is sent', async () => {
  config.geminiModel = '';
  assert.equal(geminiEnabled(), false);
  const before = calls.length;
  assert.ok((await failure()) instanceof GeminiError);
  assert.equal(calls.length, before);
  config.geminiModel = 'gemini-3.5-flash-lite';
  assert.equal(geminiEnabled(), true);
});

test('a failed call is made once: no automatic retry', async () => {
  for (const [status, body, reason] of [
    [429, PER_MINUTE, 'rate_limited'],
    [503, 'overloaded', 'unavailable'],
  ]) {
    const before = calls.length;
    queue.push([status, body], [200, answer({ ok: true })]); // a retry would be answered with the 200
    const err = await failure();
    assert.equal(err.reason, reason);
    assert.equal(calls.length, before + 1);
    queue.length = 0;
  }
  // A busy minute does not switch the AI off: the next request is sent normally.
  assert.equal(geminiQuotaExhausted(), false);
  queue.push([200, answer({ ok: true })]);
  assert.deepEqual(await ask(), { ok: true });
});

// Last on purpose: after this the module considers the day used up.
test('once the daily quota is used up, Gemini is not called again until the Pacific day ends', async () => {
  const before = calls.length;
  queue.push([429, PER_DAY], [200, answer({ ok: true })]);
  assert.equal((await failure()).reason, 'quota_daily');
  assert.equal(calls.length, before + 1);
  assert.equal(geminiQuotaExhausted(), true);

  // Later requests fail straight away with the same reason and never reach Gemini.
  assert.equal((await failure()).reason, 'quota_daily');
  assert.equal((await failure()).reason, 'quota_daily');
  assert.equal(calls.length, before + 1);

  // The pause ends by itself when the quota day (Pacific time) is over.
  assert.equal(geminiQuotaExhausted(new Date(Date.now() + 25 * 60 * 60 * 1000)), false);
});
