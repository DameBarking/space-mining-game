import { AppError } from "./_errors.js";
import { getRunByIdRecords } from "../models/runs.model.js";
import {
    getPlayerByIdRecords,
    getPlayerByUsernameRecords,
    getPlayerByEmailRecords,
} from "../models/players.model.js";

export const pickUpdateFields = (body, allowedFields) => {
    const fields = {};
    for (const key of allowedFields) {
        if (body[key] !== undefined) fields[key] = body[key];
    }
    if (Object.keys(fields).length === 0) {
        throw new AppError("VALIDATION_ERROR", "No valid fields provided to update");
    }
    return fields;
};

export const requireRun = async (runId) => {
    const run = await getRunByIdRecords(runId);
    if (!run) throw new AppError("NOT_FOUND", `Run '${runId}' not found`);
    return run;
};

export const requirePlayer = async (playerId) => {
    const player = await getPlayerByIdRecords(playerId);
    if (!player)
        throw new AppError("NOT_FOUND", `Player '${playerId}' not found`);
    return player;
};

export const assertPlayerUsernameAndEmailAvailable = async (username, email) => {
    const existingUsername = await getPlayerByUsernameRecords(username);
    if (existingUsername)
        throw new AppError("CONFLICT", "username already taken");

    const existingEmail = await getPlayerByEmailRecords(email);
    if (existingEmail)
        throw new AppError("CONFLICT", "email already registered");
};