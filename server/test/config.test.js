import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

process.env.JWT_SECRET ??= 'test';
const { jwtSecretProblem, aiDailyMessageLimit } = await import('../src/config.js');

const EXAMPLE = 'change-me-to-a-long-random-string';
const STRONG = 'k3'.repeat(24); // 48 characters

test('jwtSecretProblem flags the example value and short secrets', () => {
  assert.match(jwtSecretProblem(EXAMPLE), /example value/);
  assert.match(jwtSecretProblem('short-secret'), /shorter than 32/);
  assert.equal(jwtSecretProblem(STRONG), null);
});

// Loads config.js in a fresh process, the way the server does at startup.
function loadConfig(env) {
  return spawnSync(process.execPath, ['--input-type=module', '-e', 'await import("./src/config.js")'], {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    env: { ...process.env, ...env },
    encoding: 'utf8',
  });
}

test('production refuses to start with a weak JWT secret; development still runs', () => {
  const example = loadConfig({ NODE_ENV: 'production', JWT_SECRET: EXAMPLE });
  assert.notEqual(example.status, 0);
  assert.match(example.stderr, /JWT_SECRET is still the example value/);

  assert.notEqual(loadConfig({ NODE_ENV: 'production', JWT_SECRET: 'short-secret' }).status, 0);
  assert.equal(loadConfig({ NODE_ENV: 'production', JWT_SECRET: STRONG }).status, 0);
  assert.equal(loadConfig({ NODE_ENV: 'development', JWT_SECRET: EXAMPLE }).status, 0);
});

test('AI_DAILY_MESSAGE_LIMIT: 20 when missing, 0 means no limit, anything else must be a whole number', () => {
  assert.equal(aiDailyMessageLimit(undefined), 20);
  assert.equal(aiDailyMessageLimit(''), 20);
  assert.equal(aiDailyMessageLimit('0'), 0);
  assert.equal(aiDailyMessageLimit(' 50 '), 50);
  for (const bad of ['-1', '2.5', 'ten', '20 per day']) assert.throws(() => aiDailyMessageLimit(bad), /AI_DAILY_MESSAGE_LIMIT must be a whole number/);

  // A typo stops the server at startup instead of silently removing the limit.
  const typo = loadConfig({ JWT_SECRET: STRONG, AI_DAILY_MESSAGE_LIMIT: 'ten' });
  assert.notEqual(typo.status, 0);
  assert.match(typo.stderr, /AI_DAILY_MESSAGE_LIMIT must be a whole number/);
});
