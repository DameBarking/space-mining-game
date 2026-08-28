import { AppError } from "../utils/_errors.js";
import { requireRun } from "../utils/_requestHelpers.js";
import {
    getRunInventoryRecords,
    useItemRecords,
    deleteInventoryItemRecords,
} from "../models/inventory.model.js";

// GET /api/runs/:id/inventory
export const getRunInventory = async (req, res, next) => {
    try {
        await requireRun(req.params.id);

        const inventory = await getRunInventoryRecords(req.params.id);
        if (!inventory)
            throw new AppError(
                "NOT_FOUND",
                `Inventory for run '${req.params.id}' not found`,
            );

        res.json(inventory);
    } catch (err) {
        next(err);
    }
};

/** POST /api/runs/:id/inventory/use
 *  Body: { itemId, sessionId? }
 */
export const useItem = async (req, res, next) => {
    try {
        await requireRun(req.params.id);

        const { itemId, sessionId } = req.body;
        if (!itemId)
            throw new AppError("VALIDATION_ERROR", "itemId is required");

        const result = await useItemRecords(req.params.id, itemId, sessionId);

        if (result.error === "INVENTORY_NOT_FOUND")
            throw new AppError(
                "NOT_FOUND",
                `Inventory for run '${req.params.id}' not found`,
            );
        if (result.error === "ITEM_NOT_IN_INVENTORY")
            throw new AppError(
                "NOT_FOUND",
                `Item '${itemId}' not found in inventory`,
            );
        if (result.error === "EQUIP_INSTEAD")
            throw new AppError("VALIDATION_ERROR", result.message);
        if (result.error === "PASSIVE_EFFECT")
            throw new AppError("VALIDATION_ERROR", result.message);
        if (result.error === "DOWNGRADE_DENIED")
            throw new AppError("CONFLICT", result.message);
        if (result.error === "UNKNOWN_EFFECT")
            throw new AppError("VALIDATION_ERROR", result.message);
        if (result.error === "SESSION_REQUIRED")
            throw new AppError("VALIDATION_ERROR", result.message);
        if (result.error === "SESSION_NOT_FOUND")
            throw new AppError(
                "NOT_FOUND",
                `Session '${sessionId}' not found`,
            );
        if (result.error === "SESSION_RUN_MISMATCH")
            throw new AppError(
                "VALIDATION_ERROR",
                "That session doesn't belong to this run",
            );
        if (result.error === "SESSION_ALREADY_ENDED")
            throw new AppError(
                "VALIDATION_ERROR",
                "This session has already ended",
            );
        if (result.error)
            throw new AppError(
                "VALIDATION_ERROR",
                `Could not use item: ${result.error}`,
            );

        res.json(result);
    } catch (err) {
        next(err);
    }
};

// DELETE /api/runs/:id/inventory/:itemId
export const deleteInventoryItem = async (req, res, next) => {
    try {
        await requireRun(req.params.id);

        const result = await deleteInventoryItemRecords(
            req.params.id,
            req.params.itemId,
        );

        if (result.error === "INVENTORY_NOT_FOUND")
            throw new AppError(
                "NOT_FOUND",
                `Inventory for run '${req.params.id}' not found`,
            );
        if (result.error === "ITEM_NOT_IN_INVENTORY")
            throw new AppError(
                "NOT_FOUND",
                `Item '${req.params.itemId}' not found in inventory`,
            );

        res.status(204).send();
    } catch (err) {
        next(err);
    }
};
