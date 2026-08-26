import cors from 'cors';
import express from 'express';

import { config, describeMode } from './config.js';
import { errorHandler, notFound, requestLogger } from './middleware/index.js';
import { getRepo } from './repo/index.js';
import { apisRouter, categoriesRouter } from './routes/apis.routes.js';
import { recommendRouter } from './routes/recommend.routes.js';

export function createApp(): express.Express {
  const app = express();

  app.set('trust proxy', 1); // Render and Vercel both sit behind a proxy
  app.disable('x-powered-by');

  app.use(
    cors({
      origin: config.corsOrigins.includes('*') ? true : config.corsOrigins,
      credentials: false,
      methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Admin-Token'],
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(requestLogger);

  /**
   * Health check.
   *
   * Reports which mode the service is running in rather than just "ok",
   * because the single most common confusion with this app is "why are my
   * recommendations different on the deployed version" - and the answer is
   * almost always that one environment has an LLM key and the other does not.
   */
  app.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      mode: describeMode(),
      storage: getRepo().kind,
      llm: config.llm.enabled ? { enabled: true, model: config.llm.model } : { enabled: false },
      adminWrites: config.admin.enabled,
      version: '1.0.0',
    });
  });

  app.use('/api', recommendRouter);
  app.use('/api', apisRouter);
  app.use('/api', categoriesRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
