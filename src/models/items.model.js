import { eq, gte, like, and } from "drizzle-orm";
import { db } from "../db/connection.js";
import {
    transactions,
    inventoryItems,
    items,
    shopCatalogue,
    shopTemplates,
} from "../db/schema.js";

export const getAllItemsRecords = async ({ type, price, isSingleUse, search } = {}) => {
    const query = db.select({
        id: items.id,
        name: items.name,
        type: items.type,
        description: items.description,
        effectType: items.effectType,
        effectValue: items.effectValue,
        isSingleUse: items.isSingleUse,
        price: items.price,
    }).
    from(items);

    const conditions = [];
    if (type !== undefined) conditions.push(eq(items.type, type));
    if (price !== undefined) conditions.push(gte(items.price, Number(price)));
    if (isSingleUse !== undefined)
        conditions.push(eq(items.isSingleUse, Boolean(isSingleUse)));
    if (search !== undefined && search !== "")
        conditions.push(like(items.name, `%${search}%`));

    if (conditions.length === 0) return query;
    return query.where(conditions.length === 1 ? conditions[0] : and(...conditions));
};

export const getItemsByIdRecords = async (id) => {
    const result = await db.select().from(items).where(eq(items.id, id));
    return result[0];
}

export const getItemsByNameRecords = async (name) => {
    const result = await db.select( {id: items.id }).from(items).where(eq(items.name, name))
    return result[0];
}

export const createItemRecords = async ({ id, name, type, description, effectType, effectValue, power, durationSeconds, isSingleUse, price }) => {
    await db.insert(items).values({
        id,
        name,
        type,
        description,
        effectType,
        effectValue,
        power,
        durationSeconds,
        isSingleUse,
        price
    });


    return getItemsByIdRecords(id);
};

export const updateItemRecords = async (id, fields) => {
    await db.update(items).set(fields).where(eq(items.id, id));
    return getItemsByIdRecords(id);
};

export const deleteItemRecords = async (id) => {
    await db.delete(transactions).where(eq(transactions.itemId, id));
    await db.delete(inventoryItems).where(eq(inventoryItems.itemId, id));
    await db.delete(shopCatalogue).where(eq(shopCatalogue.itemId, id));
    await db.delete(shopTemplates).where(eq(shopTemplates.itemId, id));
    await db.delete(items).where(eq(items.id, id));

};

