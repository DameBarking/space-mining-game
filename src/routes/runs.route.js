import { Router } from "express";
import {
    getRunById,
    updateRun,
    deleteRun,
    getRunsByPlayerId,
    createRun,
} from "../controllers/runs.controller.js";
import { requireAuth } from "../middleware/requireAuth.js";

const runRouter = Router();

// GET /api/runs/:id - get a single run - must be logged in (viewable for
//   any player, same as GET /api/players/:id — used by users.html/
//   history.html to browse other players' run detail)
// PUT /api/runs/:id - update run state - must be logged in AND own the run
// DELETE /api/runs/:id - permanently delete a run - must be logged in AND own the run

runRouter.get("/:id", requireAuth, getRunById);
runRouter.put("/:id", requireAuth, updateRun);
runRouter.delete("/:id", requireAuth, deleteRun);

const playerRunsRouter = Router({ mergeParams: true });

// GET /api/players/:id/runs - get all runs for a player - must be logged
//   in (viewable for any player, same reasoning as GET /api/runs/:id above)
// POST /api/players/:id/runs - start a new run - must be logged in AND be that player
playerRunsRouter.get("/", requireAuth, getRunsByPlayerId);
playerRunsRouter.post("/", requireAuth, createRun);

export { runRouter, playerRunsRouter };