import { eq, and, like } from "drizzle-orm";
import { randomUUID } from "crypto";
import { db } from "../db/connection.js";
import {
    shopTemplates,
    items,
    runs,
    inventories,
    inventoryItems,
    transactions,
    shopCatalogue,
} from "../db/schema.js";
import {
    HASH_PRIME_1,
    HASH_PRIME_2,
    HASH_PRIME_3,
    HASH_MODULO,
} from "../utils/_shopHash.js";
import { requireActiveRun } from "./runs.model.js";

const getDiscountedPrice = (seed, day, shopItemId, basePrice) => {
    const hash =
        (seed * HASH_PRIME_1 +
            day * HASH_PRIME_2 +
            shopItemId.charCodeAt(0) * HASH_PRIME_3) %
        HASH_MODULO;

    if (hash < 45) {
        const discountOptions = [0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5];
        const discountPct = discountOptions[hash % discountOptions.length];
        const finalPrice = Math.floor(basePrice * (1 - discountPct));
        return { finalPrice, discountPct, isDiscounted: true };
    }

    return { finalPrice: basePrice, discountPct: 0, isDiscounted: false };
};

export const getShopItemsRecords = async (runId, { search } = {}) => {
    const runResult = await db
        .select({
            seed: runs.seed,
            daysSurvived: runs.daysSurvived,
            id: runs.id,
        })
        .from(runs)
        .where(eq(runs.id, runId));
    const run = runResult[0];
    if (!run) return [];

    const conditions = [eq(shopCatalogue.runId, run.id)];
    if (search) conditions.push(like(items.name, `%${search}%`));

    const rows = await db
        .select({
            id: shopCatalogue.id,
            basePrice: shopCatalogue.price,
            stock: shopCatalogue.stock,
            item: {
                id: items.id,
                name: items.name,
                type: items.type,
                description: items.description,
                effectType: items.effectType,
                effectValue: items.effectValue,
                power: items.power,
                isSingleUse: items.isSingleUse,
            },
        })
        .from(shopCatalogue)
        .innerJoin(items, eq(shopCatalogue.itemId, items.id))
        .where(and(...conditions));

    return rows.map((r) => {
        const { finalPrice, discountPct, isDiscounted } = getDiscountedPrice(
            run.seed,
            run.daysSurvived,
            r.id,
            r.basePrice,
        );
        return { ...r, price: finalPrice, isDiscounted, discountPct };
    });
};

export const getShopCatalogueByIdRecords = async (id) => {
    const result = await db
        .select({
            id: shopCatalogue.id,
            runId: shopCatalogue.runId,
            price: shopCatalogue.price,
            stock: shopCatalogue.stock,
            item: {
                id: items.id,
                name: items.name,
                type: items.type,
                description: items.description,
                effectType: items.effectType,
                effectValue: items.effectValue,
                power: items.power,
                isSingleUse: items.isSingleUse,
            },
        })
        .from(shopCatalogue)
        .innerJoin(items, eq(shopCatalogue.itemId, items.id))
        .where(eq(shopCatalogue.id, id));

    return result[0];
};

export const getShopItemByItemIdRecords = async (itemId) => {
    const result = await db
        .select({ id: shopTemplates.id })
        .from(shopTemplates)
        .where(eq(shopTemplates.itemId, itemId));
    return result[0];
};

export const createShopItemRecords = async ({ itemId, price, stock }) => {
    const templateId = randomUUID();
    await db
        .insert(shopTemplates)
        .values({ id: templateId, itemId, price, defaultStock: stock });

    const activeRuns = await db
        .select({ id: runs.id })
        .from(runs)
        .where(eq(runs.isActive, true));

    for (const run of activeRuns) {
        await db.insert(shopCatalogue).values({
            id: randomUUID(),
            runId: run.id,
            itemId,
            price,
            stock,
        });
    }

    return getShopCatalogueByIdRecords(templateId);
};

export const updateShopItemRecords = async (id, fields) => {
    await db.update(shopCatalogue).set(fields).where(eq(shopCatalogue.id, id));
    return getShopCatalogueByIdRecords(id);
};

export const purchaseItemRecords = async ({ runId, shopItemId }) => {
    const shopItem = await getShopCatalogueByIdRecords(shopItemId);
    if (!shopItem) return { error: "SHOP_ITEM_NOT_FOUND" };
    if (shopItem.stock <= 0) return { error: "OUT_OF_STOCK" };

    const runResult = await db
        .select({
            id: runs.id,
            money: runs.money,
            seed: runs.seed,
            daysSurvived: runs.daysSurvived,
            isActive: runs.isActive,
        })
        .from(runs)
        .where(eq(runs.id, runId));
    const run = runResult[0];

    const runError = requireActiveRun(run);
    if (runError) return runError;
    if (shopItem.runId !== run.id) return { error: "SHOP_ITEM_NOT_FOUND" };

    const inventoryResult = await db
        .select({ id: inventories.id })
        .from(inventories)
        .where(eq(inventories.runId, runId));
    const inventory = inventoryResult[0];

    if (shopItem.item.type === "tool" || shopItem.item.type === "upgrade") {
        const alreadyOwned = inventory
            ? await db
                  .select({ id: inventoryItems.id })
                  .from(inventoryItems)
                  .where(
                      and(
                          eq(inventoryItems.inventoryId, inventory.id),
                          eq(inventoryItems.itemId, shopItem.item.id),
                      ),
                  )
            : [];
        if (alreadyOwned[0]) return { error: "ALREADY_OWNED" };
    }

    const { finalPrice } = getDiscountedPrice(
        run.seed,
        run.daysSurvived,
        shopItemId,
        shopItem.price,
    );
    if (run.money < finalPrice) return { error: "INSUFFICIENT_MONEY" };

    await db
        .update(runs)
        .set({ money: run.money - finalPrice })
        .where(eq(runs.id, runId));

    await db
        .update(shopCatalogue)
        .set({ stock: shopItem.stock - 1 })
        .where(eq(shopCatalogue.id, shopItemId));

    const existingInvItem = await db
        .select({ id: inventoryItems.id, quantity: inventoryItems.quantity })
        .from(inventoryItems)
        .where(
            and(
                eq(inventoryItems.inventoryId, inventory.id),
                eq(inventoryItems.itemId, shopItem.item.id),
            ),
        );

    if (existingInvItem[0]) {
        await db
            .update(inventoryItems)
            .set({ quantity: existingInvItem[0].quantity + 1 })
            .where(eq(inventoryItems.id, existingInvItem[0].id));
    } else {
        await db.insert(inventoryItems).values({
            id: randomUUID(),
            inventoryId: inventory.id,
            itemId: shopItem.item.id,
            quantity: 1,
        });
    }

    const txn = await db
        .insert(transactions)
        .values({
            id: randomUUID(),
            runId,
            itemId: shopItem.item.id,
            pricePaid: finalPrice,
        })
        .returning();

    return { success: true, transaction: txn[0] };
};
