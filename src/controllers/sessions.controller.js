import { AppError } from "../utils/_errors.js";
import {
    createSessionRecords,
    endSessionRecords,
    getSessionByIdRecords,
    getSessionsByRunIdRecords,
    getSessionBlocksRecords,
    getSessionStateRecords,
    startMineRecords,
    completeMineRecords,
    cancelMineRecords,
} from "../models/sessions.model.js";
import { requireRun } from "../utils/_requestHelpers.js";

// GET /api/runs/:id/sessions
export const getSessionsByRun = async (req, res, next) => {
    try {
        await requireRun(req.params.id);

        const result = await getSessionsByRunIdRecords(req.params.id);
        res.json(result);
    } catch (err) {
        next(err);
    }
};

// GET /api/sessions/:id
export const getSessionById = async (req, res, next) => {
    try {
        const session = await getSessionByIdRecords(req.params.id);
        if (!session)
            throw new AppError(
                "NOT_FOUND",
                `Session '${req.params.id}' not found`,
            );
        res.json(session);
    } catch (err) {
        next(err);
    }
};

// GET /api/sessions/:id/blocks
export const getSessionBlocks = async (req, res, next) => {
    try {
        const session = await getSessionByIdRecords(req.params.id);
        if (!session)
            throw new AppError(
                "NOT_FOUND",
                `Session '${req.params.id}' not found`,
            );

        const result = await getSessionBlocksRecords(req.params.id);
        res.json(result);
    } catch (err) {
        next(err);
    }
};

// GET /api/sessions/:id/state

export const getSessionState = async (req, res, next) => {
    try {
        const result = await getSessionStateRecords(req.params.id);
        if (result.error === "SESSION_NOT_FOUND")
            throw new AppError(
                "NOT_FOUND",
                `Session '${req.params.id}' not found`,
            );

        res.json(result);
    } catch (err) {
        next(err);
    }
};

/** POST /api/runs/:id/sessions
 *  Body: { mapId }
 */
export const createSession = async (req, res, next) => {
    try {
        const { mapId } = req.body;
        if (!mapId) throw new AppError("VALIDATION_ERROR", "mapId is required");

        const result = await createSessionRecords({
            runId: req.params.id,
            mapId,
        });

        if (result.error === "RUN_NOT_FOUND")
            throw new AppError("NOT_FOUND", `Run '${req.params.id}' not found`);
        if (result.error === "RUN_ENDED")
            throw new AppError(
                "VALIDATION_ERROR",
                "This run has already ended",
            );
        if (result.error === "MAP_NOT_FOUND")
            throw new AppError("NOT_FOUND", `Map '${mapId}' not found`);
        if (result.error === "LEVEL_TOO_LOW")
            throw new AppError(
                "VALIDATION_ERROR",
                "Run level is too low for this map",
            );
        if (result.error === "SESSION_ALREADY_ACTIVE")
            throw new AppError(
                "VALIDATION_ERROR",
                "There is already an active session for this run",
            );
        if (result.error)
            throw new AppError(
                "VALIDATION_ERROR",
                `Could not start session: ${result.error}`,
            );

        res.status(201).json(result);
    } catch (err) {
        next(err);
    }
};

const throwMineError = (result, sessionId, blockId) => {
    if (result.error === "SESSION_NOT_FOUND")
        throw new AppError("NOT_FOUND", `Session '${sessionId}' not found`);
    if (result.error === "SESSION_ENDED")
        throw new AppError(
            "VALIDATION_ERROR",
            "This session has already ended",
        );
    if (result.error === "BLOCK_NOT_FOUND")
        throw new AppError(
            "NOT_FOUND",
            `Block '${blockId}' not found in this session`,
        );
    if (result.error === "ALREADY_MINED")
        throw new AppError(
            "VALIDATION_ERROR",
            "This block has already been mined",
        );
    if (result.error === "NOT_MINABLE")
        throw new AppError("VALIDATION_ERROR", "This block isn't exposed yet");
    if (result.error === "NO_ENERGY")
        throw new AppError(
            "VALIDATION_ERROR",
            "Not enough energy left to mine",
        );
    if (result.error === "TOOL_TOO_WEAK")
        throw new AppError(
            "VALIDATION_ERROR",
            "Equipped tool isn't strong enough for this block",
        );
    if (result.error === "ALREADY_MINING")
        throw new AppError(
            "CONFLICT",
            "Another block is already being mined — cancel or complete it first",
        );
    if (result.error === "NOT_ACTIVE_MINING")
        throw new AppError(
            "CONFLICT",
            "This block isn't the one currently being mined",
        );
    if (result.error === "TOO_EARLY")
        throw new AppError(
            "CONFLICT",
            `Not enough time has passed yet (${result.secondsRemaining.toFixed(2)}s remaining)`,
        );
    if (result.error === "RUN_NOT_FOUND")
        throw new AppError("NOT_FOUND", "Associated run not found");
    if (result.error === "MAP_NOT_FOUND")
        throw new AppError("NOT_FOUND", "Associated map not found");
    if (result.error === "TIME_EXPIRED")
        throw new AppError(
            "VALIDATION_ERROR",
            "This dive's time has run out — end the session instead",
        );

    if (result.error)
        throw new AppError(
            "VALIDATION_ERROR",
            `Mining action failed: ${result.error}`,
        );
};

// POST /api/sessions/:id/blocks/:blockId/start-mine

export const startMine = async (req, res, next) => {
    try {
        const result = await startMineRecords(
            req.params.id,
            req.params.blockId,
        );
        if (result.error) {
            throwMineError(result, req.params.id, req.params.blockId);
        }
        res.status(201).json(result);
    } catch (err) {
        next(err);
    }
};

// POST /api/sessions/:id/blocks/:blockId/complete-mine

export const completeMine = async (req, res, next) => {
    try {
        const result = await completeMineRecords(
            req.params.id,
            req.params.blockId,
        );
        if (result.error) {
            throwMineError(result, req.params.id, req.params.blockId);
        }
        res.json(result);
    } catch (err) {
        next(err);
    }
};

// POST /api/sessions/:id/blocks/:blockId/cancel-mine

export const cancelMine = async (req, res, next) => {
    try {
        const result = await cancelMineRecords(
            req.params.id,
            req.params.blockId,
        );
        if (result.error) {
            throwMineError(result, req.params.id, req.params.blockId);
        }
        res.json(result);
    } catch (err) {
        next(err);
    }
};

// PUT /api/sessions/:id/end

export const endSession = async (req, res, next) => {
    try {
        const result = await endSessionRecords(req.params.id);

        if (result.error === "SESSION_NOT_FOUND")
            throw new AppError(
                "NOT_FOUND",
                `Session '${req.params.id}' not found`,
            );
        if (result.error === "SESSION_ALREADY_ENDED")
            throw new AppError(
                "VALIDATION_ERROR",
                "This session has already ended",
            );
        if (result.error === "SESSION_BUSY")
            throw new AppError(
                "CONFLICT",
                "This session is already being ended elsewhere — please try again",
            );
        if (result.error === "RUN_NOT_FOUND")
            throw new AppError("NOT_FOUND", "Associated run not found");
        if (result.error === "MAP_NOT_FOUND")
            throw new AppError("NOT_FOUND", "Associated map not found");
        if (result.error)
            throw new AppError(
                "VALIDATION_ERROR",
                `Could not end session: ${result.error}`,
            );
        res.json(result);
    } catch (err) {
        next(err);
    }
};
