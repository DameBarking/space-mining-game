import { eq, lte } from "drizzle-orm";
import { db } from "../db/connection.js";
import { maps } from "../db/schema.js";

export const getAllMapsRecords = async ({ level } = {}) => {
    const query = db.select().from(maps);

    if (level !== undefined) {
        return query.where(lte(maps.minLevel, Number(level)));
    }

    return query;
};

export const getMapByIdRecords = async (id) => {
    const result = await db.select().from(maps).where(eq(maps.id, id));
    return result[0];
};
