import { AppError } from "../utils/_errors.js";
import {
    createItemRecords,
    getAllItemsRecords,
    getItemsByIdRecords,
    getItemsByNameRecords,
    updateItemRecords,
    deleteItemRecords,
} from "../models/items.model.js";
import { randomUUID } from 'crypto';
import { pickUpdateFields } from "../utils/_requestHelpers.js";

/** GET /api/items
 *  Query params: ?type=tool, ?price=20, ?isSingleUse=true, ?search=pick
 */
export const getAllItems = async (req, res, next) => {
    try {
        let { type, price, isSingleUse, search } = req.query;
        if (isSingleUse !== undefined) {
            const parsedIsSingleUse =
                isSingleUse === true || isSingleUse === "true"
                    ? true
                    : isSingleUse === false || isSingleUse === "false"
                      ? false
                      : undefined;

            if (parsedIsSingleUse === undefined) {
                throw new AppError(
                    "VALIDATION_ERROR",
                    "isSingleUse must be a boolean",
                );
            }
            isSingleUse = parsedIsSingleUse
        }

        const result = await getAllItemsRecords({ type, price, isSingleUse, search });
        res.json(result);
    } catch (err) {
        next(err);
    }
};

// GET /api/items/:id
export const getItemsById = async (req, res, next) => {
    try {
        const items = await getItemsByIdRecords(req.params.id);
        if (!items)
            throw new AppError(
                "NOT_FOUND",
                `Item '${req.params.id}' not found`,
            );
        res.json(items);
    } catch (err) {
        next(err);
    }
};

/**POST /api/items
 *  Body: {name, type, description, effectType, effectValue, power, durationSeconds, isSingleUse, price }
 */
export const createItem = async (req, res, next) => {
    try {
        const {
            name,
            type,
            description,
            effectType,
            effectValue,
            power,
            durationSeconds,
            isSingleUse,
            price,
        } = req.body;

        if (!name) throw new AppError("VALIDATION_ERROR", "name is required");
        if (!type) throw new AppError("VALIDATION_ERROR", "type is required");
        if (!description)
            throw new AppError("VALIDATION_ERROR", "description is required");
        if (!effectType)
            throw new AppError("VALIDATION_ERROR", "effectType is required");
        if (effectValue === undefined)
            throw new AppError("VALIDATION_ERROR", "effectValue is required");
        if (price === undefined)
            throw new AppError("VALIDATION_ERROR", "price is required");

        const parsedIsSingleUse =
            isSingleUse === true || isSingleUse === "true"
                ? true
                : isSingleUse === false || isSingleUse === "false"
                  ? false
                  : undefined;

        if (parsedIsSingleUse === undefined) {
            throw new AppError(
                "VALIDATION_ERROR",
                "isSingleUse must be a boolean",
            );
        }

        const existingItem = await getItemsByNameRecords(name);
        if (existingItem)
            throw new AppError("CONFLICT", "item name already taken");

        const item = await createItemRecords({
            id: randomUUID(),
            name,
            type,
            description,
            effectType,
            effectValue,
            power: power === undefined ? 1 : power,
            durationSeconds,
            isSingleUse: parsedIsSingleUse,
            price,
        });

        res.status(201).json(item);
    } catch (err) {
        next(err);
    }
};

/** PUT /api/items/:id
 *  Body: any subset of { name, type, description, effectType, effectValue, power, isSingleUse, price }
 */
export const updateItem = async (req, res, next) => {
    try {
        const item = await getItemsByIdRecords(req.params.id);
        if (!item)
            throw new AppError(
                "NOT_FOUND",
                `item '${req.params.id}' not found`,
            );

        const fields = pickUpdateFields(req.body, [
            "name",
            "type",
            "description",
            "effectType",
            "effectValue",
            "power",
            "isSingleUse",
            "price",
            "durationSeconds"
        ]);


        if (fields.isSingleUse !== undefined) {
            const parsed =
                fields.isSingleUse === true || fields.isSingleUse === "true"
                    ? true
                    : fields.isSingleUse === false ||
                        fields.isSingleUse === "false"
                      ? false
                      : undefined;

            if (parsed === undefined) {
                throw new AppError(
                    "VALIDATION_ERROR",
                    "isSingleUse must be a boolean",
                );
            }

            fields.isSingleUse = parsed;
        }

        if (fields.name && fields.name !== item.name) {
            const existing = await getItemsByNameRecords(
                fields.name,
            );
            if (existing)
                throw new AppError(
                    "CONFLICT",
                    "name already taken",
                );
        }

        const updated = await updateItemRecords(req.params.id, fields);
        res.json(updated);
    } catch (err) {
        next(err);
    }
};

// DELETE /api/items/:id
export const deleteItem = async (req, res, next) => {
    try {
        const item = await getItemsByIdRecords(req.params.id);
        if (!item)
            throw new AppError(
                "NOT_FOUND",
                `item '${req.params.id}' not found`,
            );

        await deleteItemRecords(req.params.id);
        res.status(204).send();
    } catch (err) {
        next(err);
    }
};
