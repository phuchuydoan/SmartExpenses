import { createApp } from './app.js';
import { config, JWT_SECRET_HELP } from './config.js';
import { prisma } from './db.js';
import { runMaintenanceForAll } from './services/maintenance.js';
import { geminiEnabled } from './services/gemini.js';

const app = createApp();

const server = app.listen(config.port, () => {
  console.log(`SmartSpend API listening on http://localhost:${config.port}`);
  if (geminiEnabled()) {
    const chatLimit = config.aiDailyMessageLimit ? `${config.aiDailyMessageLimit} chat messages per user per day` : 'no daily chat limit';
    console.log(`Gemini AI: enabled (${config.geminiModel}, ${chatLimit})`);
  } else {
    const missing = [!config.geminiApiKey && 'GEMINI_API_KEY', !config.geminiModel && 'GEMINI_MODEL'].filter(Boolean).join(' and ');
    console.log(`Gemini AI: disabled - set ${missing} in .env to enable`);
  }
  if (config.jwtSecretWarning) {
    console.warn(`Warning: ${config.jwtSecretWarning}. Fine for local development; with NODE_ENV=production the server will not start. ${JWT_SECRET_HELP}`);
  }
});

// Hourly: recurring transactions, bill reminders, unusual spending, weekly report.
const timer = setInterval(() => runMaintenanceForAll().catch(console.error), 60 * 60 * 1000);
timer.unref();

async function shutdown() {
  clearInterval(timer);
  server.close();
  await prisma.$disconnect();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
