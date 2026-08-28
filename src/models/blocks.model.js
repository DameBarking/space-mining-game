import { lte } from "drizzle-orm";
import { db } from "../db/connection.js";
import { blocks } from "../db/schema.js";

export const getAllBlocksRecords = async ({ maxLevel } = {}) => {
    const query = db.select().from(blocks);

    if (maxLevel !== undefined) {
        return query.where(lte(blocks.level, Number(maxLevel)));
    }

    return query;
};
