import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import routes from './routes/index.js';
import { createModels } from './models/index.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';

/**
 * Builds the Express app. The database and settings are passed in
 * so tests can use an in-memory database.
 */
export function createApp({ db, clientDist }) {
  const app = express();
  app.disable('x-powered-by');
  app.locals.models = createModels(db);

  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: true,
        // This game is also played over plain http on a LAN or in Docker, so don't force https.
        directives: { 'upgrade-insecure-requests': null },
      },
    }),
  );
  app.use(express.json({ limit: '100kb' }));

  app.use('/api', rateLimit({ windowMs: 60_000, limit: 300, standardHeaders: 'draft-7', legacyHeaders: false }));
  app.use('/api', routes);
  app.use('/api', notFound);

  // In production the built React app is served by Express as well.
  if (clientDist && fs.existsSync(path.join(clientDist, 'index.html'))) {
    app.use(express.static(clientDist));
    app.use((req, res, next) => {
      if (req.method !== 'GET') return next();
      res.sendFile(path.join(clientDist, 'index.html')); // lets React Router handle the URL
    });
  }

  app.use(errorHandler);
  return app;
}
