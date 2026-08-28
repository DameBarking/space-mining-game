import { eq, and } from "drizzle-orm";
import { randomUUID } from "crypto";
import { db } from "../db/connection.js";
import {
    inventories,
    inventoryItems,
    items,
    activeEffects,
    playerMapSessions,
    runs,
} from "../db/schema.js";

const DEFAULT_BUFF_DURATION_SECONDS = 30;

const getInventoryRowByRunId = async (runId) => {
    const result = await db
        .select({ id: inventories.id })
        .from(inventories)
        .where(eq(inventories.runId, runId));
    return result[0];
};

export const getRunInventoryRecords = async (runId) => {
    const inventory = await getInventoryRowByRunId(runId);
    if (!inventory) return null;

    const contents = await db
        .select({
            id: inventoryItems.id,
            quantity: inventoryItems.quantity,
            createdAt: inventoryItems.createdAt,
            item: {
                id: items.id,
                name: items.name,
                type: items.type,
                description: items.description,
                effectType: items.effectType,
                effectValue: items.effectValue,
                power: items.power,
                durationSeconds: items.durationSeconds,
                isSingleUse: items.isSingleUse,
            },
        })
        .from(inventoryItems)
        .innerJoin(items, eq(inventoryItems.itemId, items.id))
        .where(eq(inventoryItems.inventoryId, inventory.id));

    return {
        id: inventory.id,
        runId,
        items: contents,
    };
};

const getInventoryItemRecords = async (inventoryId, itemId) => {
    const result = await db
        .select({
            id: inventoryItems.id,
            quantity: inventoryItems.quantity,
            itemId: inventoryItems.itemId,
        })
        .from(inventoryItems)
        .where(
            and(
                eq(inventoryItems.inventoryId, inventoryId),
                eq(inventoryItems.itemId, itemId),
            ),
        );

    return result[0];
};

const applyTimedEffectRecords = async (runId, item) => {
    const durationSeconds = item.durationSeconds ?? DEFAULT_BUFF_DURATION_SECONDS;
    const now = Date.now();

    const existingResult = await db
        .select()
        .from(activeEffects)
        .where(
            and(
                eq(activeEffects.runId, runId),
                eq(activeEffects.effectType, item.effectType),
            ),
        );
    const existing = existingResult[0];
    const existingIsActive = existing && new Date(existing.expiresAt).getTime() > now;

    if (existingIsActive && item.effectValue < existing.value) {
        return {
            error: "DOWNGRADE_DENIED",
            message: `A stronger ${item.effectType} effect (${existing.value}) is already active until ${existing.expiresAt}`,
        };
    }

    const expiresAt = new Date(now + durationSeconds * 1000).toISOString();

    if (existing) {
        await db
            .update(activeEffects)
            .set({ value: item.effectValue, sourceItemId: item.id, expiresAt })
            .where(eq(activeEffects.id, existing.id));
    } else {
        await db.insert(activeEffects).values({
            id: randomUUID(),
            runId,
            effectType: item.effectType,
            value: item.effectValue,
            sourceItemId: item.id,
            expiresAt,
        });
    }

    return { value: item.effectValue, expiresAt };
};

export const getEffectiveStatRecords = async (runId, effectType) => {
    const inventory = await getInventoryRowByRunId(runId);

    let permanent = 0;
    if (inventory) {
        const owned = await db
            .select({ effectValue: items.effectValue })
            .from(inventoryItems)
            .innerJoin(items, eq(inventoryItems.itemId, items.id))
            .where(
                and(
                    eq(inventoryItems.inventoryId, inventory.id),
                    eq(items.type, "upgrade"),
                    eq(items.effectType, effectType),
                ),
            );
        permanent = owned.reduce((sum, row) => sum + row.effectValue, 0);
    }

    const activeResult = await db
        .select()
        .from(activeEffects)
        .where(
            and(
                eq(activeEffects.runId, runId),
                eq(activeEffects.effectType, effectType),
            ),
        );
    const active = activeResult[0];
    const temporary =
        active && new Date(active.expiresAt).getTime() > Date.now()
            ? active.value
            : 0;

    return { effectType, permanent, temporary, total: permanent + temporary };
};

export const useItemRecords = async (runId, itemId, sessionId) => {
    const inventory = await getInventoryRowByRunId(runId);
    if (!inventory) return { error: "INVENTORY_NOT_FOUND" };
    const invItem = await getInventoryItemRecords(inventory.id, itemId);
    if (!invItem) return { error: "ITEM_NOT_IN_INVENTORY" };

    const itemResult = await db
        .select()
        .from(items)
        .where(eq(items.id, itemId));
    const item = itemResult[0];

    if (item.type === "tool") {
        return {
            error: "EQUIP_INSTEAD",
            message: "Tools should be equipped via PUT /api/runs/:id, not used",
        };
    }
    if (item.type === "upgrade") {
        return {
            error: "PASSIVE_EFFECT",
            message:
                "Upgrades apply automatically once owned — there's nothing to use",
        };
    }
    if (item.type !== "consumable") {
        return {
            error: "UNKNOWN_EFFECT",
            message: `Unknown item type: ${item.type}`,
        };
    }

    let effectResult;
    if (item.effectType === "energy_restore" || item.effectType === "time_extend") {
        if (!sessionId) {
            return {
                error: "SESSION_REQUIRED",
                message: "This item can only be used during an active dive",
            };
        }

        const sessionResult = await db
            .select()
            .from(playerMapSessions)
            .where(eq(playerMapSessions.id, sessionId));
        const session = sessionResult[0];
        if (!session) return { error: "SESSION_NOT_FOUND" };
        if (session.runId !== runId) return { error: "SESSION_RUN_MISMATCH" };
        if (session.endTime) return { error: "SESSION_ALREADY_ENDED" };

        if (item.effectType === "energy_restore") {
            const runResult = await db.select().from(runs).where(eq(runs.id, runId));
            const run = runResult[0];
            const { total: maxEnergyBonus } = await getEffectiveStatRecords(
                runId,
                "max_energy",
            );
            const effectiveMaxEnergy = run.maxEnergy + maxEnergyBonus;
            const newEnergyLeft = Math.min(
                effectiveMaxEnergy,
                Math.round(session.energyLeft + item.effectValue),
            );
            await db
                .update(playerMapSessions)
                .set({ energyLeft: newEnergyLeft })
                .where(eq(playerMapSessions.id, sessionId));
            effectResult = { value: item.effectValue, expiresAt: null, energyLeft: newEnergyLeft };
        } else {
            const newTimeSpent = Math.round(session.timeSpent + item.effectValue);
            await db
                .update(playerMapSessions)
                .set({ timeSpent: newTimeSpent })
                .where(eq(playerMapSessions.id, sessionId));
            effectResult = { value: item.effectValue, expiresAt: null, timeSpent: newTimeSpent };
        }
    } else {
        effectResult = await applyTimedEffectRecords(runId, item);
        if (effectResult.error) return effectResult;
    }

    let remainingQuantity = invItem.quantity;
    if (item.isSingleUse) {
        remainingQuantity = invItem.quantity - 1;
        if (remainingQuantity <= 0) {
            await db
                .delete(inventoryItems)
                .where(eq(inventoryItems.id, invItem.id));
        } else {
            await db
                .update(inventoryItems)
                .set({ quantity: remainingQuantity })
                .where(eq(inventoryItems.id, invItem.id));
        }
    }

    return {
        success: true,
        effectApplied: item.effectType,
        value: effectResult.value,
        expiresAt: effectResult.expiresAt,
        ...(effectResult.energyLeft !== undefined
            ? { energyLeft: effectResult.energyLeft }
            : {}),
        ...(effectResult.timeSpent !== undefined
            ? { timeSpent: effectResult.timeSpent }
            : {}),
        remainingQuantity: item.isSingleUse
            ? remainingQuantity
            : invItem.quantity,
    };
};

export const deleteInventoryItemRecords = async (runId, itemId) => {
    const inventory = await getInventoryRowByRunId(runId);
    if (!inventory) return { error: "INVENTORY_NOT_FOUND" };

    const invItem = await getInventoryItemRecords(inventory.id, itemId);
    if (!invItem) return { error: "ITEM_NOT_IN_INVENTORY" };

    await db.delete(inventoryItems).where(eq(inventoryItems.id, invItem.id));
    return { success: true };
};
