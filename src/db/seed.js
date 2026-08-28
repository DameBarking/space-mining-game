import { randomUUID } from "crypto";
import {
    players,
    runs,
    items,
    inventories,
    inventoryItems,
    shopTemplates,
    shopCatalogue,
    maps,
    blocks,
    sessionBlocks,
    playerMapSessions,
    transactions,
} from "./schema.js";

// --- Sample data ---
const sampleItems = [
    // ── Tools (type: tool, effectType: mining_speed) ──
    {
        id: randomUUID(),
        name: "Wood Pickaxe",
        type: "tool",
        description:
            "A rickety wooden pickaxe. Better than bare hands, barely.",
        effectType: "mining_speed",
        effectValue: 1.0,
        power: 1,
        isSingleUse: false,
        price: 0,
    },
    {
        id: randomUUID(),
        name: "Stone Pickaxe",
        type: "tool",
        description: "A sturdier stone-headed pickaxe with a bit more bite.",
        effectType: "mining_speed",
        effectValue: 1.5,
        power: 1,
        isSingleUse: false,
        price: 175,
    },
    {
        id: randomUUID(),
        name: "Bronze Pickaxe",
        type: "tool",
        description:
            "A cast bronze head that chews through mid-tier ore with ease.",
        effectType: "mining_speed",
        effectValue: 2.0,
        power: 2,
        isSingleUse: false,
        price: 250,
    },
    {
        id: randomUUID(),
        name: "Copper Pickaxe",
        type: "tool",
        description:
            "A well-balanced copper pickaxe, noticeably faster than bronze.",
        effectType: "mining_speed",
        effectValue: 2.5,
        power: 2,
        isSingleUse: false,
        price: 300,
    },
    {
        id: randomUUID(),
        name: "Iron Pickaxe",
        type: "tool",
        description:
            "A forged iron head, strong enough to reach the deeper veins.",
        effectType: "mining_speed",
        effectValue: 3.0,
        power: 3,
        isSingleUse: false,
        price: 500,
    },
    {
        id: randomUUID(),
        name: "Gold Pickaxe",
        type: "tool",
        description:
            "Soft but surprisingly fast, trading toughness for raw speed.",
        effectType: "mining_speed",
        effectValue: 4.5,
        power: 2,
        isSingleUse: false,
        price: 525,
    },
    {
        id: randomUUID(),
        name: "Diamond Pickaxe",
        type: "tool",
        description:
            "Diamond-tipped and built to break almost anything underground.",
        effectType: "mining_speed",
        effectValue: 4.0,
        power: 4,
        isSingleUse: false,
        price: 800,
    },
    {
        id: randomUUID(),
        name: "Drill",
        type: "tool",
        description:
            "A motorized drill that tears through blocks with minimal effort.",
        effectType: "mining_speed",
        effectValue: 5.25,
        power: 4,
        isSingleUse: false,
        price: 1800,
    },
    {
        id: randomUUID(),
        name: "Fish",
        type: "tool",
        description:
            "It's... a fish. Somehow it still counts as a mining tool.",
        effectType: "mining_speed",
        effectValue: 1.1,
        power: 1,
        isSingleUse: false,
        price: -20, // as intended
    },
    {
        id: randomUUID(),
        name: "Fishstick",
        type: "tool",
        description:
            "It's... a fish, on a stick?",
        effectType: "mining_speed",
        effectValue: 10,
        power: 4,
        isSingleUse: false,
        price: 9999,
    },

    // ── Consumables (type: consumable, single-use, stack in inventory) ──
    {
        id: randomUUID(),
        name: "Carrot",
        type: "consumable",
        description: "A crunchy carrot that restores a bit of energy.",
        effectType: "energy_restore",
        effectValue: 15,
        isSingleUse: true,
        price: 25,
    },
    {
        id: randomUUID(),
        name: "Cake Slice",
        type: "consumable",
        description: "A sweet slice of cake for a decent energy boost.",
        effectType: "energy_restore",
        effectValue: 30,
        isSingleUse: true,
        price: 70,
    },
    {
        id: randomUUID(),
        name: "Chocolate",
        type: "consumable",
        description: "A rich chocolate bar packed with a solid energy boost.",
        effectType: "energy_restore",
        effectValue: 50,
        isSingleUse: true,
        price: 120,
    },
    {
        id: randomUUID(),
        name: "Roasted Turkey",
        type: "consumable",
        description:
            "A full roasted turkey, a serious energy refill for one dive.",
        effectType: "energy_restore",
        effectValue: 80,
        isSingleUse: true,
        price: 155,
    },
    {
        id: randomUUID(),
        name: "Mushroom",
        type: "consumable",
        description: "A strange mushroom that slightly boosts your earnings.",
        effectType: "money_multiplier",
        effectValue: 1.1,
        isSingleUse: true,
        durationSeconds: 30,
        price: 250,
    },
    {
        id: randomUUID(),
        name: "Ice Cream",
        type: "consumable",
        description: "A cool treat that sweetens your haul.",
        effectType: "money_multiplier",
        effectValue: 1.3,
        isSingleUse: true,
        durationSeconds: 35,
        price: 450,
    },
    {
        id: randomUUID(),
        name: "Coconut",
        type: "consumable",
        description:
            "A rare coconut said to almost double your fortune underground.",
        effectType: "money_multiplier",
        effectValue: 1.7,
        isSingleUse: true,
        durationSeconds: 40,
        price: 1205,
    },
    {
        id: randomUUID(),
        name: "Stopwatch",
        type: "consumable",
        description:
            "An edible watch that somehow extends your time.",
        effectType: "time_extend",
        effectValue: 20,
        isSingleUse: true,
        price: 280,
    },

    // ── Permanent upgrades (type: upgrade, one purchase per run) ──
    {
        id: randomUUID(),
        name: "Healthy Hearts",
        type: "upgrade",
        description:
            "Permanently increases your max energy, letting you dive longer.",
        effectType: "max_energy",
        effectValue: 25,
        isSingleUse: false,
        price: 750,
    },
    {
        id: randomUUID(),
        name: "Kings Crown",
        type: "upgrade",
        description:
            "A royal crown that greatly boosts your max energy for good.",
        effectType: "max_energy",
        effectValue: 50,
        isSingleUse: false,
        price: 1650,
    },
    {
        id: randomUUID(),
        name: "Robotic Eyes",
        type: "upgrade",
        description:
            "Cybernetic eyes that let you see one extra layer of blocks below the surface.",
        effectType: "vision",
        effectValue: 1,
        isSingleUse: false,
        price: 2400,
    },
    {
        id: randomUUID(),
        name: "Magnet",
        type: "upgrade",
        description:
            "A powerful magnet that permanently boosts the money you collect.",
        effectType: "money_multiplier",
        effectValue: 1.5,
        isSingleUse: false,
        price: 5000,
    },
    {
        id: randomUUID(),
        name: "Dice",
        type: "upgrade",
        description:
            "Lucky dice that permanently improve your odds of finding rare minerals.",
        effectType: "mineral_rarity",
        effectValue: 0.5,
        isSingleUse: false,
        price: 4650,
    },
];


const DEFAULT_STOCK_BY_TYPE = {
    tool: 10,
    consumable: 25,
    upgrade: 5,
};

const sampleShopTemplates = sampleItems.map((item) => ({
    id: randomUUID(),
    itemId: item.id,
    price: item.price,
    defaultStock: DEFAULT_STOCK_BY_TYPE[item.type] ?? 5,
}));




const sampleMaps = [
    {
        id: randomUUID(),
        name: "Lunar",
        minLevel: 1,
        mineralRate: 1,
        verticalScreens: 5,
        screenWidth: 11,
        screenHeight: 6, // 11x6 (16:9-ish)
        endBonus: 10,
        blockLevel: 1, // Stone, Tin
    },
    {
        id: randomUUID(),
        name: "Verdalara",
        minLevel: 2,
        mineralRate: 1.2,
        verticalScreens: 8,
        screenWidth: 12,
        screenHeight: 7, // 12x7
        endBonus: 20,
        blockLevel: 2, // + Copper
    },
    {
        id: randomUUID(),
        name: "Pyroxis",
        minLevel: 5,
        mineralRate: 1.5,
        verticalScreens: 10,
        screenWidth: 16,
        screenHeight: 9, // 16x9, exact 16:9
        endBonus: 40,
        blockLevel: 3, // + Iron
    },
    {
        id: randomUUID(),
        name: "Cindrakar",
        minLevel: 10,
        mineralRate: 1.8,
        verticalScreens: 12,
        screenWidth: 20,
        screenHeight: 11, // 20x11
        endBonus: 80,
        blockLevel: 4, // + Gold
    },
    {
        id: randomUUID(),
        name: "Aurelion",
        minLevel: 15,
        mineralRate: 2,
        verticalScreens: 15,
        screenWidth: 20,
        screenHeight: 11, // 20x11
        endBonus: 240,
        blockLevel: 5, // + Diamond (everything)
    },
    {
        id: randomUUID(),
        name: "Neruvia",
        minLevel: 25,
        mineralRate: 2.5,
        verticalScreens: 21,
        screenWidth: 20,
        screenHeight: 11, // 20x11
        endBonus: 720,
        blockLevel: 5, // everything
    },
];


const sampleBlocks = [
    {
        id: "block-001",
        mineralType: "Stone",
        miningDuration: 1.0,
        value: 0,
        mineralRarity: 1.0,
        requiredPower: 1,
        level: 1,
    },
    {
        id: "block-002",
        mineralType: "Tin",
        miningDuration: 2.0,
        value: 2,
        mineralRarity: 2.0,
        requiredPower: 1,
        level: 1,
    },
    {
        id: "block-003",
        mineralType: "Copper",
        miningDuration: 3.5,
        value: 5,
        mineralRarity: 4.0,
        requiredPower: 2,
        level: 2,
    },
    {
        id: "block-004",
        mineralType: "Iron",
        miningDuration: 6.5,
        value: 12,
        mineralRarity: 5.0,
        requiredPower: 2,
        level: 3,
    },
    {
        id: "block-005",
        mineralType: "Gold",
        miningDuration: 10.0,
        value: 27,
        mineralRarity: 8.0,
        requiredPower: 3,
        level: 4,
    },
    {
        id: "block-006",
        mineralType: "Diamond",
        miningDuration: 18.0,
        value: 81,
        mineralRarity: 12.0,
        requiredPower: 3,
        level: 5,
    },
];



// --- Seed function ---

export const seed = async (db) => {
    await db.insert(items).values(sampleItems);
    await db.insert(players).values(samplePlayers);
    await db.insert(runs).values(sampleRuns);
    await db.insert(inventories).values(sampleInventories);
    await db.insert(inventoryItems).values(sampleInventoryItems);
    await db.insert(shopTemplates).values(sampleShopTemplates);
    await db
        .insert(shopCatalogue)
        .values(sampleShopCatalogue);
    await db.insert(maps).values(sampleMaps);
    await db.insert(blocks).values(sampleBlocks);
};
