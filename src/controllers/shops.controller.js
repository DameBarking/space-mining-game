import { randomUUID } from "crypto";
import { AppError } from "../utils/_errors.js";
import {
    createShopItemRecords,
    getShopCatalogueByIdRecords,
    getShopItemByItemIdRecords,
    getShopItemsRecords,
    purchaseItemRecords,
    updateShopItemRecords,
} from "../models/shops.model.js";
import { getPlayerByIdRecords } from "../models/players.model.js";
import { getItemsByIdRecords } from "../models/items.model.js";
import { pickUpdateFields } from "../utils/_requestHelpers.js";

// GET /api/shop/items?runId=xxx (runId required), ?search=pick (optional)
export const getShopItems = async (req, res, next) => {
    try {
        const { runId, search } = req.query;
        if (runId === undefined) throw new AppError("VALIDATION_ERROR", "runId is required")
        const result = await getShopItemsRecords(runId, { search });
        res.json(result);
    } catch (err) {
        next(err);
    }
};

/** POST /api/shop/items
 *  body: { itemId, price, stock }
 */
export const createShopItem = async (req, res, next) => {
    try {
        const { itemId, price, stock } = req.body;

        if (!itemId)
            throw new AppError("VALIDATION_ERROR", "itemId is required");
        if (stock === undefined)
            throw new AppError("VALIDATION_ERROR", "stock is required");

        const item = await getItemsByIdRecords(itemId);
        if (!item)
            throw new AppError("NOT_FOUND", `Item '${itemId}' not found`);

        const existing = await getShopItemByItemIdRecords(itemId);
        if (existing)
            throw new AppError(
                "CONFLICT",
                "Item is already listed in the shop",
            );

        const finalPrice = price !== undefined ? price : item.price;

        const shopItem = await createShopItemRecords({
            id: randomUUID(),
            itemId,
            price: finalPrice,
            stock,
        });

        res.status(201).json(shopItem);
    } catch (err) {
        next(err);
    }
};

/** PUT /api/shop/items/:id
 *  body: any subset of { price, stock }
 */
export const updateShopItem = async (req, res, next) => {
    try {
        const shopItem = await getShopCatalogueByIdRecords(req.params.id);
        if (!shopItem)
            throw new AppError(
                "NOT_FOUND",
                `Shop item '${req.params.id}' not found`,
            );

        const fields = pickUpdateFields(req.body, ["price", "stock"]);

        const updated = await updateShopItemRecords(
            req.params.id,
            fields,
        );
        res.json(updated);
    } catch (err) {
        next(err);
    }
};

/** POST /api/shop/purchase
 *  body: { runId, shopItemId }
 */
export const purchaseItem = async (req, res, next) => {
    try {
        const { runId, shopItemId } = req.body;

        if (!runId) throw new AppError("VALIDATION_ERROR", "runId is required");
        if (!shopItemId)
            throw new AppError("VALIDATION_ERROR", "shopItemId is required");

        const result = await purchaseItemRecords({
            runId,
            shopItemId,
        });

        if (result.error === "SHOP_ITEM_NOT_FOUND")
            throw new AppError(
                "NOT_FOUND",
                `Shop item '${shopItemId}' not found`,
            );
        if (result.error === "OUT_OF_STOCK")
            throw new AppError("VALIDATION_ERROR", "Item is out of stock");
        if (result.error === "RUN_NOT_FOUND")
            throw new AppError("NOT_FOUND", `Run '${runId}' not found`);
        if (result.error === "RUN_ENDED")
            throw new AppError(
                "VALIDATION_ERROR",
                "This run has already ended",
            );
        if (result.error === "INSUFFICIENT_MONEY")
            throw new AppError(
                "VALIDATION_ERROR",
                "Run does not have enough money",
            );
        if (result.error === "ALREADY_OWNED")
            throw new AppError(
                "CONFLICT",
                "You already own this — tools and upgrades can only be bought once per run",
            );

        if (result.error)
            throw new AppError(
                "VALIDATION_ERROR",
                `Purchase failed: ${result.error}`,
            );

        res.status(201).json(result.transaction);
    } catch (err) {
        next(err);
    }
};
