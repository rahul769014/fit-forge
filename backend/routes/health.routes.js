import { Router } from 'express';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { getEmailDiagnostics } from '../services/email.service.js';

const router = Router();

router.get('/', (_req, res) => {
  const dbStates = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };

  res.status(200).json({
    status: 'ok',
    service: 'fit-forge-api',
    environment: env.nodeEnv,
    database: dbStates[mongoose.connection.readyState] || 'unknown',
    timestamp: new Date().toISOString(),
    // Render sets RENDER_GIT_COMMIT automatically: shows which commit is live.
    commit: (process.env.RENDER_GIT_COMMIT || '').slice(0, 7) || null,
    email: getEmailDiagnostics(),
  });
});

export default router;
