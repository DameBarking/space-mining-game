import { eq, like } from "drizzle-orm";
import { db } from "../db/connection.js";
import { players, runs } from "../db/schema.js";
import { deleteRunRecords } from "./runs.model.js";

export const getAllPlayersRecords = async ({ username } = {}) => {
    const query = db
        .select({
            id: players.id,
            username: players.username,
            createdAt: players.createdAt,
        })
        .from(players);

    if (username !== undefined) {
        return query.where(like(players.username, `%${username}%`));
    }

    return query;
};

export const getPlayerByIdRecords = async (id) => {
    const result = await db
        .select({
            id: players.id,
            username: players.username,
            email: players.email,
            createdAt: players.createdAt,
            tutorialCompleted: players.tutorialCompleted,
        })
        .from(players)
        .where(eq(players.id, id));

    return result[0];
};

export const setTutorialCompletedRecords = async (id) => {
    await db
        .update(players)
        .set({ tutorialCompleted: true })
        .where(eq(players.id, id));
    return getPlayerByIdRecords(id);
};

export const getPlayerByUsernameRecords = async (username) => {
    const result = await db
        .select({ id: players.id })
        .from(players)
        .where(eq(players.username, username));
    return result[0];
};

export const getPlayerByEmailRecords = async (email) => {
    const result = await db
        .select({ id: players.id })
        .from(players)
        .where(eq(players.email, email));
    return result[0];
};

export const createPlayerRecords = async ({
    id,
    username,
    passwordHash,
    email,
}) => {
    await db.insert(players).values({ id, username, passwordHash, email });
    return getPlayerByIdRecords(id);
};

export const updatePlayerRecords = async (id, fields) => {
    await db.update(players).set(fields).where(eq(players.id, id));
    return getPlayerByIdRecords(id);
};

export const deletePlayerRecords = async (id) => {
    const playerRuns = await db
        .select({ id: runs.id })
        .from(runs)
        .where(eq(runs.playerId, id));

    for (const run of playerRuns) {
        await deleteRunRecords(run.id);
    }

    await db.delete(players).where(eq(players.id, id));
};

export const getPlayerWithPasswordRecords = async (username) => {
    const result = await db
        .select({
            id: players.id,
            username: players.username,
            email: players.email,
            passwordHash: players.passwordHash,
            createdAt: players.createdAt,
        })
        .from(players)
        .where(eq(players.username, username));

    return result[0];
};

export const getPlayerWithPasswordByIdRecords = async (id) => {
    const result = await db
        .select({
            id: players.id,
            username: players.username,
            email: players.email,
            passwordHash: players.passwordHash,
            createdAt: players.createdAt,
        })
        .from(players)
        .where(eq(players.id, id));

    return result[0];
};

export const updatePlayerPasswordRecords = async (id, passwordHash) => {
    await db.update(players).set({ passwordHash }).where(eq(players.id, id));
    return getPlayerByIdRecords(id);
};