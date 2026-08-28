import { Router } from "express";
import {
    createSession,
    endSession,
    getSessionById,
    getSessionBlocks,
    getSessionState,
    getSessionsByRun,
    startMine,
    completeMine,
    cancelMine,
} from "../controllers/sessions.controller.js";

const sessionsRouter = Router();

// GET /api/sessions/:id - get a specific session details
// GET /api/sessions/:id/blocks - get the generated block layout for a session
// GET /api/sessions/:id/state - live energyLeft/timeLeft/blocksMined/moneyCollected + block layout + any in-progress mining action
// POST /api/sessions/:id/blocks/:blockId/start-mine - begin mining a block
// POST /api/sessions/:id/blocks/:blockId/complete-mine - claim a block once its (server-validated) mining duration has actually elapsed
// POST /api/sessions/:id/blocks/:blockId/cancel-mine - abandon an in-progress mine with no penalty
// PUT /api/sessions/:id/end - end and submit today's results
sessionsRouter.get("/:id", getSessionById);
sessionsRouter.get("/:id/blocks", getSessionBlocks);
sessionsRouter.get("/:id/state", getSessionState);
sessionsRouter.post("/:id/blocks/:blockId/start-mine", startMine);
sessionsRouter.post("/:id/blocks/:blockId/complete-mine", completeMine);
sessionsRouter.post("/:id/blocks/:blockId/cancel-mine", cancelMine);
sessionsRouter.put("/:id/end", endSession);

const runSessionsRouter = Router({ mergeParams: true });

// GET /api/runs/:id/sessions - get full session history for a run
// POST /api/runs/:id/sessions — start today's session
runSessionsRouter.get("/", getSessionsByRun);
runSessionsRouter.post("/", createSession);

export { sessionsRouter, runSessionsRouter };
