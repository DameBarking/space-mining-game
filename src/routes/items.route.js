import { Router } from 'express';
import { createItem, deleteItem, getAllItems, getItemsById, updateItem } from '../controllers/items.controller.js';
import { adminOnly } from "../middleware/adminOnly.js";

const itemRouter = Router()

// GET /api/items - get all items, with filters 
// GET /api/items/:id - get a single item

// POST /api/items - create an item (admin only)
// PUT /api/items/:id - update an item (admin only)
// DELETE /api/items/:id - delete an item (admin only)

itemRouter.get("/", getAllItems);
itemRouter.get("/:id", getItemsById);
itemRouter.post("/", adminOnly, createItem);
itemRouter.put("/:id", adminOnly, updateItem);
itemRouter.delete("/:id", adminOnly, deleteItem);


export default itemRouter;