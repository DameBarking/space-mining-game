import { Router } from "express";
import { adminOnly } from "../middleware/adminOnly.js";
import { createShopItem, getShopItems, purchaseItem, updateShopItem } from "../controllers/shops.controller.js";

const shopRouter = Router();

// GET  /api/shop/items - get all shop items with full item details
// POST /api/shop/purchase - player buys an item from the shop

// POST /api/shop/items - admin lists a new item in the shop (admin only)
// PUT  /api/shop/items/:id - admin updates price or restocks an item (admin only)


shopRouter.get("/items", getShopItems);
shopRouter.post("/purchase", purchaseItem);
shopRouter.post("/items", adminOnly, createShopItem);
shopRouter.put("/items/:id", adminOnly, updateShopItem);


export default shopRouter;
