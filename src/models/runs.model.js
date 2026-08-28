import { eq, inArray } from "drizzle-orm";
import { db } from "../db/connection.js";
import {
    runs,
    inventories,
    inventoryItems,
    transactions,
    playerMapSessions,
    sessionBlocks,
    shopCatalogue,
    activeEffects,
    items,
    shopTemplates,
} from "../db/schema.js";
import { randomUUID } from "crypto";
import { getEffectiveStatRecords } from "./inventory.model.js";

const withEffectiveMaxEnergy = async (run) => {
    if (!run) return run;
    const { total } = await getEffectiveStatRecords(run.id, "max_energy");
    return { ...run, maxEnergy: run.maxEnergy + total };
};

const RUN_COLUMNS = {
    id: runs.id,
    playerId: runs.playerId,
    daysSurvived: runs.daysSurvived,
    level: runs.level,
    xpToNextLevel: runs.xpToNextLevel,
    totalBlocksMined: runs.totalBlocksMined,
    money: runs.money,
    lifetimeMoney: runs.lifetimeMoney,
    maxEnergy: runs.maxEnergy,
    bonus: runs.bonus,
    equippedToolId: runs.equippedToolId,
    isActive: runs.isActive,
    seed: runs.seed,
    createdAt: runs.createdAt,
};

export const requireActiveRun = (run) => {
    if (!run) return { error: "RUN_NOT_FOUND" };
    if (!run.isActive) return { error: "RUN_ENDED" };
    return null;
};

export const getRunsByPlayerIdRecords = async (playerId) => {
    const rows = await db
        .select(RUN_COLUMNS)
        .from(runs)
        .where(eq(runs.playerId, playerId));

    return Promise.all(rows.map(withEffectiveMaxEnergy));
};

export const getRunByIdRecords = async (id) => {
    const result = await db
        .select(RUN_COLUMNS)
        .from(runs)
        .where(eq(runs.id, id));

    return withEffectiveMaxEnergy(result[0]);
};

export const createRunRecords = async (playerId) => {
    const id = randomUUID();
    const seed = Math.floor(Math.random() * 1000000);

    await db.insert(runs).values({ id, playerId, seed });

    const templates = await db.select().from(shopTemplates);
    for (const template of templates) {
        await db.insert(shopCatalogue).values({
            id: randomUUID(),
            runId: id,
            itemId: template.itemId,
            price: template.price,
            stock: template.defaultStock,
        });
    }

    await db.insert(inventories).values({ id: randomUUID(), runId: id });

    return getRunByIdRecords(id);
};

export const updateRunRecords = async (id, fields) => {
    await db.update(runs).set(fields).where(eq(runs.id, id));
    return getRunByIdRecords(id);
};

export const deleteRunRecords = async (id) => {
    const runSessions = await db
        .select({ id: playerMapSessions.id })
        .from(playerMapSessions)
        .where(eq(playerMapSessions.runId, id));

    if (runSessions.length) {
        await db
            .delete(sessionBlocks)
            .where(
                inArray(
                    sessionBlocks.sessionId,
                    runSessions.map((s) => s.id),
                ),
            );
    }

    await db.delete(playerMapSessions).where(eq(playerMapSessions.runId, id));
    await db.delete(transactions).where(eq(transactions.runId, id));
    await db.delete(activeEffects).where(eq(activeEffects.runId, id));
    await db.delete(shopCatalogue).where(eq(shopCatalogue.runId, id));

    const runInventories = await db
        .select({ id: inventories.id })
        .from(inventories)
        .where(eq(inventories.runId, id));

    if (runInventories.length) {
        await db
            .delete(inventoryItems)
            .where(
                inArray(
                    inventoryItems.inventoryId,
                    runInventories.map((inv) => inv.id),
                ),
            );
    }

    await db.delete(inventories).where(eq(inventories.runId, id));
    await db.delete(runs).where(eq(runs.id, id));
};
