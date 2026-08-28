import { desc } from "drizzle-orm";
import { db } from "../db/connection.js";
import { runs, players } from "../db/schema.js";
import { eq } from "drizzle-orm";

const SORT_COLUMNS = {
    days: runs.daysSurvived,
    blocks: runs.totalBlocksMined,
    money: runs.lifetimeMoney,
};

export const getLeaderboardRecords = async (limit = 10, sort = "days") => {
    const orderCol = SORT_COLUMNS[sort] ?? SORT_COLUMNS.days;

    const results = await db
        .select({
            runId: runs.id,
            playerId: players.id,
            username: players.username,
            daysSurvived: runs.daysSurvived,
            level: runs.level,
            totalBlocksMined: runs.totalBlocksMined,
            lifetimeMoney: runs.lifetimeMoney,
            isActive: runs.isActive,
            createdAt: runs.createdAt,
        })
        .from(runs)
        .innerJoin(players, eq(runs.playerId, players.id))
        .orderBy(desc(orderCol))
        .limit(limit);

    return results;
};
