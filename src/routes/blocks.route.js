import { Router } from "express";
import { getAllBlocks } from "../controllers/blocks.controller.js";

const blockRouter = Router();

// GET /api/blocks - get the master block/ore catalogue.
// Supports ?maxLevel= to only return blocks a given map's blockLevel can
// actually spawn (block.level <= maxLevel).

blockRouter.get("/", getAllBlocks);

export default blockRouter;
