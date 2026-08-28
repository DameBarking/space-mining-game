import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";

// Players table: core identity and auth only
export const players = sqliteTable("players", {
    id: text("id").primaryKey(),
    username: text("username").notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    email: text("email").notNull().unique(),
    createdAt: text("created_at")
        .notNull()
        .$defaultFn(() => new Date().toISOString()),
    tutorialCompleted: integer("tutorial_completed", { mode: "boolean" })
        .notNull()
        .default(false),
});

// Runs table: tracks a single run's state — players can have multiple runs
export const runs = sqliteTable("runs", {
    id: text("id").primaryKey(),
    playerId: text("player_id")
        .notNull()
        .references(() => players.id),
    daysSurvived: integer("days_survived").notNull().default(0),
    level: integer("level").notNull().default(1),
    xpToNextLevel: integer("xp_to_next_level").notNull().default(101), // 100 + level(1)**3
    totalBlocksMined: integer("total_blocks_mined").notNull().default(0),
    money: integer("money").notNull().default(0),
    lifetimeMoney: integer("lifetime_money").notNull().default(0),
    maxEnergy: integer("max_energy").notNull().default(100),
    bonus: integer("bonus").notNull().default(10),
    equippedToolId: text("equipped_tool_id").references(() => items.id),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    seed: integer("seed").notNull(),
    createdAt: text("created_at")
        .notNull()
        .$defaultFn(() => new Date().toISOString()),
});

// Items table: master list of all tools, consumables, and upgrades
export const items = sqliteTable("items", {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    type: text("type").notNull(), // 'tool' | 'consumable' | 'upgrade'
    description: text("description").notNull(),
    effectType: text("effect_type").notNull(),
    effectValue: real("effect_value").notNull().default(0),
    power: integer("power").notNull().default(1), // tool strength tier; only meaningful for type: 'tool'
    durationSeconds: integer("duration_seconds"), // how long a consumable's effect lasts; null for tools/upgrades (permanent/passive)
    isSingleUse: integer("is_single_use", { mode: "boolean" })
        .notNull()
        .default(false),
    price: integer("price").notNull().default(0),
});

// Inventories table: one inventory per run
export const inventories = sqliteTable("inventories", {
    id: text("id").primaryKey(),
    runId: text("run_id")
        .notNull()
        .references(() => runs.id),
});

// Inventory items: the actual items inside a run's inventory
export const inventoryItems = sqliteTable("inventory_items", {
    id: text("id").primaryKey(),
    inventoryId: text("inventory_id")
        .notNull()
        .references(() => inventories.id),
    itemId: text("item_id")
        .notNull()
        .references(() => items.id),
    quantity: integer("quantity").notNull().default(1),
    createdAt: text("created_at")
        .notNull()
        .$defaultFn(() => new Date().toISOString()),
});


// ShopTemplates: the shop template used and updated when a new run starts
export const shopTemplates = sqliteTable("shop_templates", {
    id: text("id").primaryKey(),
    itemId: text("item_id").notNull().references(() => items.id),
    price: integer("price").notNull(),
    defaultStock: integer("default_stock").notNull().default(5),
});

// Shop items within the shop
export const shopCatalogue = sqliteTable("shop_catalogue", {
    id: text("id").primaryKey(),
    runId: text("run_id")
        .notNull()
        .references(() => runs.id),
    itemId: text("item_id")
        .notNull()
        .references(() => items.id),
    price: integer("price").notNull(),
    stock: integer("stock").notNull().default(0),
});

// Maps table: mineable maps with varying difficulty
export const maps = sqliteTable("maps", {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    minLevel: integer("min_level").notNull().default(1),
    mineralRate: real("mineral_rate").notNull().default(1.0),
    verticalScreens: integer("vertical_screens").notNull().default(1),
    screenWidth: integer("screen_width").notNull().default(10),
    screenHeight: integer("screen_height").notNull().default(6),
    endBonus: integer("end_bonus").notNull().default(0),
    blockLevel: integer("block_level").notNull().default(1),
});

// Blocks table: Master block table
export const blocks = sqliteTable("blocks", {
    id: text("id").primaryKey(),
    mineralType: text("mineral_type").notNull(),
    miningDuration: real("mining_duration").notNull().default(1.0),
    value: integer("value").notNull().default(0),
    mineralRarity: real("mineral_rarity").notNull().default(1.0),
    requiredPower: integer("required_power").notNull().default(1), // min tool power needed to mine this block
    level: integer("level").notNull().default(1), // tier gate
});

// Generated blocks in a session
export const sessionBlocks = sqliteTable("session_blocks", {
    id: text("id").primaryKey(),
    sessionId: text("session_id")
        .notNull()
        .references(() => playerMapSessions.id),
    blockId: text("block_id")
        .notNull()
        .references(() => blocks.id), // the block type
    positionX: integer("position_x").notNull(),
    positionY: integer("position_y").notNull(),
    isMined: integer("is_mined", { mode: "boolean" }).notNull().default(false),
});

// Player map sessions: tracks each time a player plays a map within a run
export const playerMapSessions = sqliteTable("player_map_sessions", {
    id: text("id").primaryKey(),
    runId: text("run_id")
        .notNull()
        .references(() => runs.id),
    mapId: text("map_id")
        .notNull()
        .references(() => maps.id),
    startTime: text("start_time")
        .notNull()
        .$defaultFn(() => new Date().toISOString()),
    endTime: text("end_time"),
    dayNumber: integer("day_number").notNull(), // snapshot of run.daysSurvived when this session was created
    timeSpent: integer("time_spent").notNull().default(200), // seconds
    quota: integer("quota").notNull().default(0), // money quota to hit
    energyLeft: integer("energy_left").notNull().default(0),
    visionBonus: integer("vision_bonus").notNull().default(0),
    blocksMined: integer("blocks_mined").notNull().default(0),
    moneyCollected: integer("money_collected").notNull().default(0),
    win: integer("win", { mode: "boolean" }).notNull().default(false),
    activeMiningBlockId: text("active_mining_block_id").references(
        () => sessionBlocks.id,
    ),
    activeMiningStartedAt: text("active_mining_started_at"),
});

// Active (timed) consumable effects
export const activeEffects = sqliteTable("active_effects", {
    id: text("id").primaryKey(),
    runId: text("run_id")
        .notNull()
        .references(() => runs.id),
    effectType: text("effect_type").notNull(),
    value: real("value").notNull(),
    sourceItemId: text("source_item_id")
        .notNull()
        .references(() => items.id),
    expiresAt: text("expires_at").notNull(),
});

// Transactions table: purchase history per run
export const transactions = sqliteTable("transactions", {
    id: text("id").primaryKey(),
    runId: text("run_id")
        .notNull()
        .references(() => runs.id),
    itemId: text("item_id")
        .notNull()
        .references(() => items.id),
    pricePaid: integer("price_paid").notNull(),
    purchasedAt: text("purchased_at")
        .notNull()
        .$defaultFn(() => new Date().toISOString()),
});
