import express, { Router } from 'express';
import { requirePlayer } from '../middleware/player.js';
import { getProgress, renamePlayer, resetProgress } from '../controllers/progress.controller.js';
import { createRun, listRuns } from '../controllers/runs.controller.js';
import { getLeaderboard } from '../controllers/leaderboard.controller.js';
import {
  checkCallsign, deleteMe, deletePicture, getConfig, getMe, requireAccount, signInWithGoogle, signOut, updateMe, uploadPicture,
} from '../controllers/auth.controller.js';
import { getPicture, getProfile, removePicture, reportPicture } from '../controllers/profile.controller.js';

const router = Router();

router.get('/health', (_req, res) => res.json({ ok: true }));
router.get('/config', getConfig);

// progress works for guests (X-Player-Id) and signed-in players (session cookie)
router.get('/progress', requirePlayer, getProgress);
router.delete('/progress', requirePlayer, resetProgress);
router.put('/player', requirePlayer, renamePlayer);

router.post('/runs', requirePlayer, createRun);
router.get('/runs', requirePlayer, listRuns);

router.get('/leaderboard', getLeaderboard); // signed-in players only

// accounts
router.get('/auth/me', getMe);
router.post('/auth/google', signInWithGoogle);
router.post('/auth/logout', signOut);
router.get('/callsign', checkCallsign);
router.put('/me', requireAccount, updateMe);
router.delete('/me', requireAccount, deleteMe);
router.put('/me/picture', requireAccount, express.raw({ type: ['image/*', 'application/octet-stream'], limit: '256kb' }), uploadPicture);
router.delete('/me/picture', requireAccount, deletePicture);

// profiles and pictures
router.get('/players/:name', getProfile);
router.post('/players/:name/report', requireAccount, reportPicture);
router.delete('/players/:name/picture', requireAccount, removePicture);
router.get('/avatars/:name', getPicture);

export default router;
