import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { isValidPlayerId } from './utils/validators.js';
import routes from './routes/index.js';
import { createModels } from './models/index.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { readSession } from './auth/session.js';
import { createGoogleVerifier } from './auth/google.js';

// Requests allowed per minute. Each player has their own allowance (keyed by their player id), so busy times
// don't block everyone. The per-address limit only stops floods from one machine (a whole office or school
// can still play together behind one address).
export const DEFAULT_LIMITS = { perPlayer: 240, runsPerPlayer: 30, perAddress: 3000 };

/**
 * Builds the Express app. The database and settings are passed in
 * so tests can use an in-memory database.
 */
export function createApp({ db, clientDist, trustProxy = false, limits = DEFAULT_LIMITS, auth = {} }) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', trustProxy);
  app.locals.models = createModels(db);
  app.locals.events = new EventEmitter(); // saved runs and new badges are announced here for the live activity feed
  // Google sign-in. Tests pass their own verify(); adminEmail can remove anyone's uploaded picture.
  app.locals.auth = {
    googleClientId: auth.googleClientId || '',
    fakeGoogle: !!auth.fakeGoogle,
    adminEmail: (auth.adminEmail || '').toLowerCase(),
    verify: auth.verify || createGoogleVerifier({ clientId: auth.googleClientId, fake: auth.fakeGoogle }),
  };

  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          // This game is also played over plain http on a LAN or in Docker, so don't force https.
          'upgrade-insecure-requests': null,
          // Sign in with Google loads its button from accounts.google.com; Google profile photos come from googleusercontent.com
          'script-src': ["'self'", 'https://accounts.google.com/gsi/client'],
          'frame-src': ["'self'", 'https://accounts.google.com/gsi/'],
          'connect-src': ["'self'", 'https://accounts.google.com/gsi/'],
          'style-src': ["'self'", "'unsafe-inline'", 'https://accounts.google.com/gsi/style'],
          'img-src': ["'self'", 'data:', 'blob:', 'https://*.googleusercontent.com'],
        },
      },
      // the Google sign-in popup needs to talk back to this page
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    }),
  );
  app.use(express.json({ limit: '100kb' }));

  const byAddress = (req) => ipKeyGenerator(req.ip);
  const byPlayer = (req) => {
    const id = req.get('X-Player-Id');
    return isValidPlayerId(id) ? `player:${id}` : `ip:${byAddress(req)}`;
  };
  const limiter = (limit, keyGenerator) =>
    rateLimit({ windowMs: 60_000, limit, keyGenerator, standardHeaders: 'draft-7', legacyHeaders: false });
  app.use('/api', limiter(limits.perAddress, byAddress));
  app.use('/api', limiter(limits.perPlayer, byPlayer));
  app.post('/api/runs', limiter(limits.runsPerPlayer, byPlayer)); // saving runs: a 1-minute run can't be posted 30+ times a minute
  app.use('/api/auth', limiter(limits.signInsPerAddress ?? 30, byAddress)); // signing in: 30 tries a minute per address
  app.use('/api', readSession); // req.account for signed-in players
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
