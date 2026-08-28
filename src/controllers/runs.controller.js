import { AppError } from "../utils/_errors.js";
import {
    getRunsByPlayerIdRecords,
    createRunRecords,
    updateRunRecords,
    deleteRunRecords,
} from "../models/runs.model.js";
import { pickUpdateFields, requireRun, requirePlayer } from "../utils/_requestHelpers.js";

// GET /api/players/:id/runs
export const getRunsByPlayerId = async (req, res, next) => {
    try {
        await requirePlayer(req.params.id);

        const result = await getRunsByPlayerIdRecords(req.params.id);
        res.json(result);
    } catch (err) {
        next(err);
    }
};

// GET /api/runs/:id
export const getRunById = async (req, res, next) => {
    try {
        const run = await requireRun(req.params.id);
        res.json(run);
    } catch (err) {
        next(err);
    }
};

// POST /api/players/:id/runs
export const createRun = async (req, res, next) => {
    try {
        const player = await requirePlayer(req.params.id);

        if (req.player.id !== player.id)
            throw new AppError(
                "UNAUTHORIZED",
                "You can only start a run for your own account",
            );

        const run = await createRunRecords(req.params.id);
        res.status(201).json(run);
    } catch (err) {
        next(err);
    }
};

// PUT /api/runs/:id

export const updateRun = async (req, res, next) => {
    try {
        const run = await requireRun(req.params.id);

        if (req.player.id !== run.playerId)
            throw new AppError(
                "UNAUTHORIZED",
                "You can only update your own run",
            );

        const fields = pickUpdateFields(req.body, [
            "daysSurvived",
            "level",
            "xpToNextLevel",
            "totalBlocksMined",
            "money",
            "lifetimeMoney",
            "maxEnergy",
            "equippedToolId",
            "isActive",
        ]);

        if (fields.isActive !== undefined) {
            const parsed =
                fields.isActive === true || fields.isActive === "true"
                    ? true
                    : fields.isActive === false || fields.isActive === "false"
                      ? false
                      : undefined;
            if (parsed === undefined)
                throw new AppError(
                    "VALIDATION_ERROR",
                    "isActive must be a boolean",
                );
            fields.isActive = parsed;
        }

        const updated = await updateRunRecords(req.params.id, fields);
        res.json(updated);
    } catch (err) {
        next(err);
    }
};

// DELETE /api/runs/:id permanently deletes a run
export const deleteRun = async (req, res, next) => {
    try {
        const run = await requireRun(req.params.id);

        if (req.player.id !== run.playerId)
            throw new AppError(
                "UNAUTHORIZED",
                "You can only delete your own run",
            );

        await deleteRunRecords(req.params.id);
        res.status(204).send();
    } catch (err) {
        next(err);
    }
};