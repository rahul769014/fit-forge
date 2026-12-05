import app from './app.js';
import { env, getServiceReadiness, validateEnv } from './config/env.js';
import { connectDatabase } from './config/db.js';

async function startServer() {
  const envStatus = validateEnv();
  const readiness = getServiceReadiness();

  if (!envStatus.isValid) {
    console.warn(
      `[config] Unconfigured environment variables for full features: ${envStatus.missing.join(', ')}`
    );
  }
  if (!readiness.smtpConfigured) {
    console.warn('[config] SMTP email not configured; using local JSON transport fallback.');
  }
  if (!readiness.staffNotificationEmailConfigured) {
    console.warn('[config] STAFF_NOTIFICATION_EMAIL not configured; staff alert emails skipped.');
  }

  await connectDatabase(env.mongodbUri);

  const server = app.listen(env.port, () => {
    console.log(`Fit Forge backend listening on http://localhost:${env.port} (${env.nodeEnv})`);
  });

  return server;
}

startServer().catch((error) => {
  console.error('Failed to start Fit Forge backend:', error.message);
  process.exit(1);
});
