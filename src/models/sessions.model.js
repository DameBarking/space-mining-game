import { eq, lte, gte, and } from "drizzle-orm";
import { randomUUID } from "crypto";
import { db } from "../db/connection.js";
import {
    playerMapSessions,
    runs,
    maps,
    shopCatalogue,
    blocks,
    sessionBlocks,
    items,
} from "../db/schema.js";
import { getEffectiveStatRecords } from "./inventory.model.js";
import { requireActiveRun } from "./runs.model.js";
import {
    HASH_PRIME_1,
    HASH_PRIME_2,
    HASH_PRIME_3,
    HASH_MODULO,
    STOCK_MAX,
    STOCK_MIN,
} from "../utils/_shopHash.js";

const BASE_TIME_LIMIT = 500;
const TIME_REDUCTION = 5;
const MIN_TIME_LIMIT = 120;
const BASE_QUOTA = 200;
const QUOTA_INCREMENT = 75;
export const DAYS_TILL_QUOTA = 4;
const BASE_XP_TO_NEXT_LEVEL = 100;
const XP_PER_MONEY = 5;

const ENERGY_DRAIN_PER_SEC = 1;
const MINING_TIME_TOLERANCE_SECONDS = 0.5;

const calculateSessionParams = (daysSurvived) => {
    const timeSpent = Math.max(
        BASE_TIME_LIMIT - daysSurvived * TIME_REDUCTION,
        MIN_TIME_LIMIT,
    );
    const quotaLevel = Math.floor(daysSurvived / DAYS_TILL_QUOTA);
    const quota = BASE_QUOTA + quotaLevel * QUOTA_INCREMENT;
    return { timeSpent, quota };
};

const deriveTimeLeft = (session) => {
    if (session.endTime) return 0;
    const elapsedSeconds =
        (Date.now() - new Date(session.startTime).getTime()) / 1000;
    return Math.max(0, session.timeSpent - elapsedSeconds);
};

const withDerivedFields = (session) =>
    session ? { ...session, timeLeft: deriveTimeLeft(session) } : session;

export const getSessionsByRunIdRecords = async (runId) => {
    const rows = await db
        .select()
        .from(playerMapSessions)
        .where(eq(playerMapSessions.runId, runId));
    return rows.map(withDerivedFields);
};

export const getSessionByIdRecords = async (id) => {
    const result = await db
        .select()
        .from(playerMapSessions)
        .where(eq(playerMapSessions.id, id));
    return withDerivedFields(result[0]);
};

export const getSessionBlocksRecords = async (sessionId) => {
    return db
        .select({
            id: sessionBlocks.id,
            positionX: sessionBlocks.positionX,
            positionY: sessionBlocks.positionY,
            isMined: sessionBlocks.isMined,
            blockId: blocks.id,
            mineralType: blocks.mineralType,
            miningDuration: blocks.miningDuration,
            value: blocks.value,
            mineralRarity: blocks.mineralRarity,
            requiredPower: blocks.requiredPower,
            level: blocks.level,
        })
        .from(sessionBlocks)
        .innerJoin(blocks, eq(sessionBlocks.blockId, blocks.id))
        .where(eq(sessionBlocks.sessionId, sessionId));
};

const isPositionMinableRecords = async (
    sessionId,
    positionX,
    positionY,
    visionBonus,
) => {
    if (positionY === 0) return true;

    const minedPositions = await db
        .select({
            positionX: sessionBlocks.positionX,
            positionY: sessionBlocks.positionY,
        })
        .from(sessionBlocks)
        .where(
            and(
                eq(sessionBlocks.sessionId, sessionId),
                eq(sessionBlocks.isMined, true),
            ),
        );

    const depth = 1 + visionBonus;
    return minedPositions.some(
        (mined) =>
            Math.abs(mined.positionX - positionX) +
                Math.abs(mined.positionY - positionY) <=
            depth,
    );
};

const getRevealedSessionBlockIdsRecords = async (
    sessionId,
    positionX,
    positionY,
    depth,
) => {
    const nearby = await db
        .select({
            id: sessionBlocks.id,
            positionX: sessionBlocks.positionX,
            positionY: sessionBlocks.positionY,
            isMined: sessionBlocks.isMined,
        })
        .from(sessionBlocks)
        .where(
            and(
                eq(sessionBlocks.sessionId, sessionId),
                gte(sessionBlocks.positionX, positionX - depth),
                lte(sessionBlocks.positionX, positionX + depth),
                gte(sessionBlocks.positionY, positionY - depth),
                lte(sessionBlocks.positionY, positionY + depth),
            ),
        );

    return nearby
        .filter((block) => {
            if (block.isMined) return false;
            const distance =
                Math.abs(block.positionX - positionX) +
                Math.abs(block.positionY - positionY);
            return distance > 0 && distance <= depth;
        })
        .map((block) => block.id);
};

const isLastRowFullyMinedRecords = async (sessionId, map) => {
    const gridHeight = map.verticalScreens * map.screenHeight;
    const unmined = await db
        .select({ id: sessionBlocks.id })
        .from(sessionBlocks)
        .where(
            and(
                eq(sessionBlocks.sessionId, sessionId),
                eq(sessionBlocks.positionY, gridHeight - 1),
                eq(sessionBlocks.isMined, false),
            ),
        );
    return unmined.length === 0;
};

const getSessionContextRecords = async (session) => {
    const runResult = await db
        .select()
        .from(runs)
        .where(eq(runs.id, session.runId));
    const run = runResult[0];
    if (!run) return { error: "RUN_NOT_FOUND" };

    const mapResult = await db
        .select()
        .from(maps)
        .where(eq(maps.id, session.mapId));
    const map = mapResult[0];
    if (!map) return { error: "MAP_NOT_FOUND" };

    let toolPower = 1;
    let toolSpeedMultiplier = 1.0;
    if (run.equippedToolId) {
        const toolResult = await db
            .select()
            .from(items)
            .where(eq(items.id, run.equippedToolId));
        const tool = toolResult[0];
        if (tool) {
            if (tool.power > 0) toolPower = tool.power;
            if (tool.effectType === "mining_speed" && tool.effectValue > 0) {
                toolSpeedMultiplier = tool.effectValue;
            }
        }
    }

    return { run, map, toolPower, toolSpeedMultiplier };
};

const computeMiningDuration = (miningDuration, map, toolSpeedMultiplier) =>
    (miningDuration * map.mineralRate) / toolSpeedMultiplier;

const getSessionBlockWithOre = async (sessionId, sessionBlockId, extraColumns) => {
    const result = await db
        .select({
            id: sessionBlocks.id,
            positionX: sessionBlocks.positionX,
            positionY: sessionBlocks.positionY,
            isMined: sessionBlocks.isMined,
            miningDuration: blocks.miningDuration,
            ...extraColumns,
        })
        .from(sessionBlocks)
        .innerJoin(blocks, eq(sessionBlocks.blockId, blocks.id))
        .where(
            and(
                eq(sessionBlocks.id, sessionBlockId),
                eq(sessionBlocks.sessionId, sessionId),
            ),
        );
    return result[0];
};

export const createSessionRecords = async ({ runId, mapId }) => {

    const runResult = await db.select().from(runs).where(eq(runs.id, runId));
    const run = runResult[0];
    const runError = requireActiveRun(run);
    if (runError) return runError;
    const mapResult = await db.select().from(maps).where(eq(maps.id, mapId));
    const map = mapResult[0];
    if (!map) return { error: "MAP_NOT_FOUND" };

    if (run.level < map.minLevel) return { error: "LEVEL_TOO_LOW" };

    const activeSessions = await db
        .select({
            id: playerMapSessions.id,
            endTime: playerMapSessions.endTime,
        })
        .from(playerMapSessions)
        .where(eq(playerMapSessions.runId, runId));

    const hasActiveSession = activeSessions.some((s) => !s.endTime);
    if (hasActiveSession) return { error: "SESSION_ALREADY_ACTIVE" };

    const { timeSpent, quota } = calculateSessionParams(run.daysSurvived);
    const { total: maxEnergyBonus } = await getEffectiveStatRecords(
        runId,
        "max_energy",
    );
    const { total: visionBonus } = await getEffectiveStatRecords(
        runId,
        "vision",
    );

    const id = randomUUID();
    await db.insert(playerMapSessions).values({
        id,
        runId,
        mapId,
        dayNumber: run.daysSurvived,
        timeSpent,
        quota,
        energyLeft: run.maxEnergy + maxEnergyBonus,
        visionBonus,
    });

    const totalBlocks =
        map.verticalScreens * map.screenWidth * map.screenHeight;
    const gridWidth = map.screenWidth;

    let blockTypes = await db
        .select()
        .from(blocks)
        .where(lte(blocks.level, map.blockLevel));
    if (blockTypes.length === 0) {
        blockTypes = await db.select().from(blocks);
    }

    const { total: mineralRarityBonus } = await getEffectiveStatRecords(
        runId,
        "mineral_rarity",
    );

    const mapRarityBonus = map.mineralRate - 1;

    const weightedPool = blockTypes.flatMap((block) => {
        const effectiveRarity = Math.max(
            0.1,
            block.mineralRarity + mineralRarityBonus + mapRarityBonus,
        );
        const weight = Math.max(1, Math.round((1 / effectiveRarity) * 10));
        return Array(weight).fill(block);
    });

    const sessionBlockRows = [];
    for (let i = 0; i < totalBlocks; i++) {
        const positionX = i % gridWidth;
        const positionY = Math.floor(i / gridWidth);
        const hash =
            (run.seed * HASH_PRIME_1 +
                run.daysSurvived * HASH_PRIME_2 +
                i * HASH_PRIME_3) %
            HASH_MODULO;
        const blockType = weightedPool[hash % weightedPool.length];

        sessionBlockRows.push({
            id: randomUUID(),
            sessionId: id,
            blockId: blockType.id,
            positionX,
            positionY,
        });
    }

    const INSERT_CHUNK_SIZE = 100;
    for (let i = 0; i < sessionBlockRows.length; i += INSERT_CHUNK_SIZE) {
        await db
            .insert(sessionBlocks)
            .values(sessionBlockRows.slice(i, i + INSERT_CHUNK_SIZE));
    }

    return getSessionByIdRecords(id);
};

export const getSessionStateRecords = async (sessionId) => {
    const session = await getSessionByIdRecords(sessionId);
    if (!session) return { error: "SESSION_NOT_FOUND" };

    const sessionBlocksList = await getSessionBlocksRecords(sessionId);

    let activeMining = null;
    if (session.activeMiningBlockId) {
        const activeBlock = sessionBlocksList.find(
            (block) => block.id === session.activeMiningBlockId,
        );
        if (activeBlock) {
            const context = await getSessionContextRecords(session);
            if (!context.error) {
                const duration = computeMiningDuration(
                    activeBlock.miningDuration,
                    context.map,
                    context.toolSpeedMultiplier,
                );
                activeMining = {
                    sessionBlockId: session.activeMiningBlockId,
                    startedAt: session.activeMiningStartedAt,
                    duration,
                };
            }
        }
    }

    return { session, blocks: sessionBlocksList, activeMining };
};

export const startMineRecords = async (sessionId, sessionBlockId) => {
    const session = await getSessionByIdRecords(sessionId);
    if (!session) return { error: "SESSION_NOT_FOUND" };
    if (session.endTime) return { error: "SESSION_ENDED" };
    if (session.timeLeft <= 0) return { error: "TIME_EXPIRED" };
    if (session.activeMiningBlockId) return { error: "ALREADY_MINING" };
    if (session.energyLeft <= 0) return { error: "NO_ENERGY" };

    const sessionBlock = await getSessionBlockWithOre(sessionId, sessionBlockId, {
        requiredPower: blocks.requiredPower,
    });
    if (!sessionBlock) return { error: "BLOCK_NOT_FOUND" };
    if (sessionBlock.isMined) return { error: "ALREADY_MINED" };

    const minable = await isPositionMinableRecords(
        sessionId,
        sessionBlock.positionX,
        sessionBlock.positionY,
        session.visionBonus,
    );
    if (!minable) return { error: "NOT_MINABLE" };

    const context = await getSessionContextRecords(session);
    if (context.error) return context;

    if (sessionBlock.requiredPower > context.toolPower) {
        return { error: "TOOL_TOO_WEAK" };
    }

    const duration = computeMiningDuration(
        sessionBlock.miningDuration,
        context.map,
        context.toolSpeedMultiplier,
    );
    const startedAt = new Date().toISOString();

    await db
        .update(playerMapSessions)
        .set({
            activeMiningBlockId: sessionBlockId,
            activeMiningStartedAt: startedAt,
        })
        .where(eq(playerMapSessions.id, sessionId));

    return { sessionBlockId, startedAt, duration };
};

export const completeMineRecords = async (sessionId, sessionBlockId) => {
    const session = await getSessionByIdRecords(sessionId);
    if (!session) return { error: "SESSION_NOT_FOUND" };
    if (session.endTime) return { error: "SESSION_ENDED" };
    if (session.activeMiningBlockId !== sessionBlockId) {
        return { error: "NOT_ACTIVE_MINING" };
    }

    const sessionBlock = await getSessionBlockWithOre(sessionId, sessionBlockId, {
        value: blocks.value,
    });
    if (!sessionBlock) return { error: "BLOCK_NOT_FOUND" };
    if (sessionBlock.isMined) return { error: "ALREADY_MINED" };

    const context = await getSessionContextRecords(session);
    if (context.error) return context;

    const duration = computeMiningDuration(
        sessionBlock.miningDuration,
        context.map,
        context.toolSpeedMultiplier,
    );

    const elapsedSeconds =
        (Date.now() - new Date(session.activeMiningStartedAt).getTime()) / 1000;
    if (elapsedSeconds + MINING_TIME_TOLERANCE_SECONDS < duration) {
        return {
            error: "TOO_EARLY",
            secondsRemaining: Math.max(0, duration - elapsedSeconds),
        };
    }

    const energyCost = duration * ENERGY_DRAIN_PER_SEC;
    const newEnergyLeft = Math.max(
        0,
        Math.round(session.energyLeft - energyCost),
    );
    const newBlocksMined = session.blocksMined + 1;
    const newMoneyCollected = session.moneyCollected + sessionBlock.value;

    const depth = 1 + session.visionBonus;
    const revealedBlockIds = await getRevealedSessionBlockIdsRecords(
        sessionId,
        sessionBlock.positionX,
        sessionBlock.positionY,
        depth,
    );

    await db
        .update(sessionBlocks)
        .set({ isMined: true })
        .where(eq(sessionBlocks.id, sessionBlockId));

    await db
        .update(playerMapSessions)
        .set({
            activeMiningBlockId: null,
            activeMiningStartedAt: null,
            energyLeft: newEnergyLeft,
            blocksMined: newBlocksMined,
            moneyCollected: newMoneyCollected,
        })
        .where(eq(playerMapSessions.id, sessionId));

    const mapCleared =
        sessionBlock.positionY ===
        context.map.verticalScreens * context.map.screenHeight - 1
            ? await isLastRowFullyMinedRecords(sessionId, context.map)
            : false;

    return {
        sessionBlockId,
        value: sessionBlock.value,
        energyLeft: newEnergyLeft,
        blocksMined: newBlocksMined,
        moneyCollected: newMoneyCollected,
        revealedBlockIds,
        mapCleared,
    };
};

export const cancelMineRecords = async (sessionId, sessionBlockId) => {
    const session = await getSessionByIdRecords(sessionId);
    if (!session) return { error: "SESSION_NOT_FOUND" };
    if (!session.activeMiningBlockId) return { success: true };
    if (session.activeMiningBlockId !== sessionBlockId) {
        return { error: "NOT_ACTIVE_MINING" };
    }

    await db
        .update(playerMapSessions)
        .set({ activeMiningBlockId: null, activeMiningStartedAt: null })
        .where(eq(playerMapSessions.id, sessionId));

    return { success: true };
};

export const endSessionRecords = async (id) => {
    try {
        return await db.transaction(async (tx) => {
            const sessionResult = await tx
                .select()
                .from(playerMapSessions)
                .where(eq(playerMapSessions.id, id));
            const session = withDerivedFields(sessionResult[0]);
            if (!session) return { error: "SESSION_NOT_FOUND" };
            if (session.endTime) return { error: "SESSION_ALREADY_ENDED" };

            const runResult = await tx
                .select()
                .from(runs)
                .where(eq(runs.id, session.runId));
            const run = runResult[0];
            if (!run) return { error: "RUN_NOT_FOUND" };

            const mapResult = await tx
                .select()
                .from(maps)
                .where(eq(maps.id, session.mapId));
            const map = mapResult[0];
            if (!map) return { error: "MAP_NOT_FOUND" };
            const mapCleared = await isLastRowFullyMinedRecords(id, map);
            const { permanent, temporary } = await getEffectiveStatRecords(
                session.runId,
                "money_multiplier",
            );
            const moneyMultiplier =
                (permanent > 0 ? permanent : 1) *
                (temporary > 0 ? temporary : 1)
            const rawMoneyCollected =
                session.moneyCollected + (mapCleared ? map.endBonus : 0);
            const moneyCollected = Math.round(
                rawMoneyCollected * moneyMultiplier,
            );
            const blocksMined = session.blocksMined;
            const isQuotaDay = (run.daysSurvived + 1) % DAYS_TILL_QUOTA === 0;
            const win = !isQuotaDay || moneyCollected >= session.quota;
            await tx
                .update(playerMapSessions)
                .set({
                    endTime: new Date().toISOString(),
                    energyLeft: session.energyLeft,
                    blocksMined,
                    moneyCollected,
                    win,
                    activeMiningBlockId: null,
                    activeMiningStartedAt: null,
                })
                .where(eq(playerMapSessions.id, id));
            const runUpdates = {
                totalBlocksMined: run.totalBlocksMined + blocksMined,
                money: Math.max(
                    0,
                    run.money +
                        moneyCollected -
                        (isQuotaDay ? session.quota : 0),
                ),
                lifetimeMoney: run.lifetimeMoney + moneyCollected,
                ...(mapCleared ? { bonus: run.bonus + map.endBonus } : {}),
            };

            const xpGained = blocksMined + moneyCollected * XP_PER_MONEY;

            let level = run.level;
            let xpToNextLevel = run.xpToNextLevel - xpGained;
            while (xpToNextLevel <= 0) {
                const overflow = -xpToNextLevel;
                level += 1;
                xpToNextLevel = BASE_XP_TO_NEXT_LEVEL + level ** 3 - overflow;
            }
            runUpdates.level = level;
            runUpdates.xpToNextLevel = xpToNextLevel;

            if (win) {
                runUpdates.daysSurvived = run.daysSurvived + 1;
                const newDay = run.daysSurvived + 1;

                const catalogueRows = await tx
                    .select()
                    .from(shopCatalogue)
                    .where(eq(shopCatalogue.runId, run.id));

                for (const row of catalogueRows) {
                    const randomise =
                        (run.seed * HASH_PRIME_1 +
                            newDay * HASH_PRIME_2 +
                            row.id.charCodeAt(0) * HASH_PRIME_3) %
                        HASH_MODULO;
                    const newStock =
                        (randomise %
                            (STOCK_MAX +
                                Math.floor(run.level / 3) -
                                STOCK_MIN +
                                1)) +
                        STOCK_MIN;
                    await tx
                        .update(shopCatalogue)
                        .set({ stock: newStock })
                        .where(eq(shopCatalogue.id, row.id));
                }
            } else {
                runUpdates.isActive = false;
            }

            await tx.update(runs).set(runUpdates).where(eq(runs.id, run.id));

            const updatedSessionResult = await tx
                .select()
                .from(playerMapSessions)
                .where(eq(playerMapSessions.id, id));
            const updatedSession = withDerivedFields(updatedSessionResult[0]);

            return { updatedSession, moneyMultiplierApplied: moneyMultiplier };
        });
    } catch (err) {
        if (err.code === "SQLITE_BUSY" || err?.cause?.code === "SQLITE_BUSY") {
            return { error: "SESSION_BUSY" };
        }
        throw err;
    }
};
