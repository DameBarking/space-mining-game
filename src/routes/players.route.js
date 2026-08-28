import { Router } from "express";
import {
    changePassword,
    completeTutorial,
    createPlayer,
    deletePlayer,
    getAllPlayers,
    getPlayerById,
    updatePlayer,
} from "../controllers/players.controller.js";
import { adminOnly } from "../middleware/adminOnly.js";
import { requireAuth } from "../middleware/requireAuth.js";


const playerRouter = Router();

// GET /api/players - get all players (supports query params), must be logged in
// GET /api/players/:id - get a single player, must be logged in
// POST /api/players - create a player (admin route)
// PUT /api/players/:id - update a player (username, email only), must be the account owner
// PUT /api/players/:id/password - change a player's password, must be the account owner
// DELETE /api/players/:id  - delete a player and all their data, must be the account owner
// POST /api/players/:id/tutorial-complete - mark the onboarding tutorial completed/dismissed, must be the account owner


playerRouter.get("/", requireAuth, getAllPlayers);
playerRouter.get("/:id", requireAuth, getPlayerById);
playerRouter.post("/", adminOnly, createPlayer);
playerRouter.put("/:id", requireAuth, updatePlayer);
playerRouter.put("/:id/password", requireAuth, changePassword);
playerRouter.post("/:id/tutorial-complete", requireAuth, completeTutorial);
playerRouter.delete("/:id", requireAuth, deletePlayer);

export default playerRouter;
