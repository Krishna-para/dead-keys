import { Router } from 'express';
import { optionalPlayer, requirePlayer } from '../middleware/player.js';
import { getProgress, renamePlayer, resetProgress } from '../controllers/progress.controller.js';
import { createRun, listRuns } from '../controllers/runs.controller.js';
import { getLeaderboard } from '../controllers/leaderboard.controller.js';

const router = Router();

router.get('/health', (_req, res) => res.json({ ok: true }));

router.get('/progress', requirePlayer, getProgress);
router.delete('/progress', requirePlayer, resetProgress);
router.put('/player', requirePlayer, renamePlayer);

router.post('/runs', requirePlayer, createRun);
router.get('/runs', requirePlayer, listRuns);

router.get('/leaderboard', optionalPlayer, getLeaderboard);

export default router;
