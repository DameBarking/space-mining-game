import { Router } from "express";
import { getAllMaps, getMapById } from "../controllers/maps.controller.js";

const mapRouter = Router();

// GET /api/maps - get all maps. Supports ?level= to only show maps a run at that level can pick
// GET /api/maps/:id - get a single map

mapRouter.get("/", getAllMaps);
mapRouter.get("/:id", getMapById);

export default mapRouter;
