import { Router } from "express";
import { getLeaderboard } from "../controllers/leaderboards.controller.js";

const router = Router();

// GET /api/leaderboard - top runs by daysSurvived (default top 10)
// GET /api/leaderboard?limit=5 - custom limit
router.get("/", getLeaderboard);

export default router;
