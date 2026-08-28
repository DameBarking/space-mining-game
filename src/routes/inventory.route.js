import { Router } from "express";
import {
    getRunInventory,
    useItem,
    deleteInventoryItem,
} from "../controllers/inventory.controller.js";
import { adminOnly } from "../middleware/adminOnly.js";
const inventoryRouter = Router({ mergeParams: true });

// GET /api/runs/:id/inventory - get run's inventory with item details
// POST /api/runs/:id/inventory/use - use an item from inventory
// DELETE /api/runs/:id/inventory/:itemId - remove an item from inventory (admin only)

inventoryRouter.get("/", getRunInventory);
inventoryRouter.post("/use", useItem);
inventoryRouter.delete("/:itemId", adminOnly, deleteInventoryItem);

export default inventoryRouter;
