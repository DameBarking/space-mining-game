# Space Mining Game: Backend API

A roguelike space mining game where players dig through procedurally generated maps, collect minerals, manage their inventory, and survive as many days as possible. Each run is a fresh start: a new shop, a new seed, and a quota system that kicks in every three days; Miss it and your run is over.

---

## Game Theme

You are a miner stationed on a remote space outpost. Each day, you pick a map to descend and mine minerals before your energy runs out or the clock expires. Money you collect can be spent in the shop inbetween days on tools to speed up mining, consumables like energy cells, and permanent upgrades. Every third day a money quota must be met or your run ends. How many days can you survive?

**The core loop:**
1. **Create a player** and **start a run**
2. **Buy items** from your run's shop using money earned from mining
3. **Start a mining session** on a map of your choice
4. Mine blocks in real time until time or energy runs out, then **end the session** — or clear every block in the map's last row and the session ends for you automatically, endBonus included
5. Survive quota day every 3 days, or the run ends
6. Repeat from step 2 until you die; check the **leaderboard** for top survivors

> **Note on gameplay logic:** The server is authoritative for every part of a dive, not just the final tally. `POST /api/runs/:id/sessions` generates and stores the session's block layout (`session_blocks`); each individual mine goes through `POST .../start-mine` and `POST .../complete-mine`, which validate timing, tool power, and energy server-side; and `PUT /api/sessions/:id/end` (or an automatic end triggered by clearing the map, see the Sessions section below) banks the results into the run. The client's job is to render the grid and drive the countdown/animations — it never gets to just report a final score.

---

## Web Dashboard

A lightweight HTML/CSS/JS frontend lives in `src/frontend/` and is served automatically alongside the API. It covers the full loop for an active run — picking a map, the real-time mining dig itself, buying from the shop, and managing inventory.

| Page | Purpose |
|---|---|
| `login.html` | Register or log in; stores the returned JWT for use on every other page |
| `menu.html` | Dashboard: your stats summary, your run list, and the global leaderboard |
| `game.html` | Per-run hub: pick a map to descend into, and view your current run's stats |
| `map.html` | The mining dig itself: renders the block grid, drives start-mine/complete-mine in real time, and can also open a finished session in read-only view mode |
| `shops.html` | Buy tools, consumables, and upgrades from your run's shop |
| `inventory.html` | Browse everything your run has bought; use consumables/upgrades or equip tools |
| `account.html` | View/edit your own username and email, change your password, delete your account |
| `users.html` | Search other players by username and browse their public profile and run history |
| `history.html` | Full run history with a detail view per run (inventory + session log) |

`game.html`, `map.html`, `shops.html`, and `inventory.html` share a minimal top bar and a floating dock instead of the main nav menu, since they're an isolated loop for an active run rather than part of the general dashboard. `map.html`'s dock drops the SHOP button (you can't leave a dive to go shopping mid-mine).

---

## Setup & Run Instructions

### Prerequisites
- Node.js v18+
- npm

### 1. Clone the repository

```bash
git clone https://github.com/DameBarking/space-mining-game.git
cd space-mining-game
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment

Create a `.env` file in the root directory:

```env
DATABASE_URL=file:local.db
ADMIN_KEY=your-secret-admin-key
JWT_SECRET=your-secret-jwt-key
JWT_EXPIRES_IN=7d
```

- `DATABASE_URL`: path to the local SQLite database file
- `ADMIN_KEY`: a secret string sent in the `x-admin-key` header to access admin-only routes (item creation/deletion, shop management, inventory correction)
- `JWT_SECRET`: secret used to sign and verify player login tokens. Set this in production — the code falls back to an insecure default if it's missing
- `JWT_EXPIRES_IN`: how long a login token stays valid (default `7d`)

### 4. Initialise and seed the database

```bash
npm run db
```

This drops and recreates all tables, then seeds sample players, runs, items, maps, blocks, sessions, shop entries, and transactions.

### 5. Start the development server

```bash
npm run dev
```

The server starts at `http://localhost:3000` by default.

### Other scripts

| Command | Description |
|---|---|
| `npm run dev` | Start with nodemon (auto-restart on file change) |
| `npm run db` | Reset and re-seed the database |
| `npm test` | Run tests with Vitest |
| `npm run export` | Export a zip (excludes `node_modules`, `.git`) |

---

## API Reference

All routes are prefixed with `/api`. Two small unprefixed-by-resource endpoints also exist: `GET /api/health` (liveness check, `{ status: "ok" }`) and `GET /api/config` (game-balance constants the frontend shouldn't hardcode, currently `{ daysTillQuota }`). Auto-generated Swagger docs are served at `/api-docs`.

Every error response has the shape `{ error: { code, message, status } }` (see `src/utils/_errors.js`); the tables below list the possible HTTP status codes per route.

Admin-only routes (marked *(admin)*) require the header: `x-admin-key: <your ADMIN_KEY>`.

Routes marked *(auth)* require the header: `Authorization: Bearer <token>`, where `<token>` is the JWT returned by `/api/auth/register` or `/api/auth/login`. **Only the Players and Runs routes actually enforce this today** — Sessions, Shop, Inventory, Items, Maps, Blocks, and Leaderboard have no `requireAuth` middleware attached, so they're callable by anyone who knows the relevant id, token or not. This is called out explicitly in the Assumptions section below.

---

### Auth: `/api/auth`

| Method | Route | Body | Description | Status Codes |
|---|---|---|---|---|
| POST | `/api/auth/register` | `{ username, email, password }` | Create a player account (password hashed with bcrypt, `password` min. 6 chars) and return the player + a JWT | 201, 400, 409 |
| POST | `/api/auth/login` | `{ username, password }` | Verify credentials and return the player + a JWT | 200, 400, 401 |

---

### Players: `/api/players` *(auth)*

All routes below require a valid `Authorization: Bearer <token>` header.

| Method | Route | Body | Description | Status Codes |
|---|---|---|---|---|
| GET | `/api/players` | - | Get all players (public fields only — no email). Supports `?username=` substring filter | 200, 401 |
| GET | `/api/players/:id` | - | Get a single player by ID. `email` is only included when the requester is that player | 200, 401, 404 |
| POST | `/api/players` *(admin)* | `{ username, password, email }` | Create a player directly (admin route, separate from self-service registration) | 201, 400, 409 |
| PUT | `/api/players/:id` | `{ username?, email? }` | Update your own username and/or email. Fails if `:id` isn't the logged-in player, or if the new username is taken | 200, 400, 401, 404, 409 |
| PUT | `/api/players/:id/password` | `{ currentPassword, newPassword }` | Change your own password (`newPassword` min. 6 chars). Fails if `:id` isn't the logged-in player or `currentPassword` is wrong | 200, 400, 401, 404 |
| DELETE | `/api/players/:id` | - | Delete your own account and all its data. Fails if `:id` isn't the logged-in player | 204, 401, 404 |
| POST | `/api/players/:id/tutorial-complete` | - | Mark the onboarding tutorial as completed/dismissed (set on a genuine finish and on skip, either way it shouldn't show again). Fails if `:id` isn't the logged-in player | 200, 401, 404 |

---

### Runs: `/api/runs` and `/api/players/:id/runs` *(auth)*

A **run** is a single playthrough. Players can have multiple runs (including past ended ones). `GET`s are viewable for any player (e.g. for `users.html`/`history.html` browsing someone else's history) — only creating, updating, and deleting a run are restricted to its owner.

| Method | Route | Body | Description | Status Codes |
|---|---|---|---|---|
| GET | `/api/players/:id/runs` | - | Get all runs for a player | 200, 401, 404 |
| POST | `/api/players/:id/runs` | - | Start a new run for your own account (auto-creates inventory and shop). Fails if `:id` isn't the logged-in player | 201, 401, 404 |
| GET | `/api/runs/:id` | - | Get a single run by ID | 200, 401, 404 |
| PUT | `/api/runs/:id` | any subset of `{ daysSurvived, level, xpToNextLevel, totalBlocksMined, money, lifetimeMoney, maxEnergy, equippedToolId, isActive }` | Manually update run fields. Fails if `:id` isn't your own run | 200, 400, 401, 404 |
| DELETE | `/api/runs/:id` | - | Permanently delete a run and all related records. Fails if `:id` isn't your own run | 204, 401, 404 |

A run object also includes `bonus` (a permanent, growing bonus banked as money whenever a map's last row is fully cleared — see Sessions below) and `seed`/`createdAt`. `bonus` isn't in the updatable-fields list above; it only ever changes via that mechanic, not by hand.

---

### Sessions: `/api/runs/:id/sessions` and `/api/sessions/:id`

A **session** represents one day of mining in a run. Mining itself is real-time and server-authoritative: each block goes through `start-mine` → (wait out its duration) → `complete-mine`, not a single "submit my results" call.

| Method | Route | Body | Description | Status Codes |
|---|---|---|---|---|
| GET | `/api/runs/:id/sessions` | - | Get all sessions for a run | 200, 404 |
| POST | `/api/runs/:id/sessions` | `{ mapId }` | Start today's session: generates the block layout and calculates the time limit + quota for the run's current day. Fails if the run has ended, already has an active session, or is below the map's `minLevel` | 201, 400, 404 |
| GET | `/api/sessions/:id` | - | Get a single session by ID, including derived `timeLeft` | 200, 404 |
| GET | `/api/sessions/:id/blocks` | - | Get the session's full block layout (position, mineral type, mining duration/value, `isMined`) | 200, 404 |
| GET | `/api/sessions/:id/state` | - | Get everything a reconnect needs in one call: the live session (`energyLeft`, derived `timeLeft`, `blocksMined`, `moneyCollected`), the full block layout, and any in-progress mine (`activeMining`) | 200, 404 |
| POST | `/api/sessions/:id/blocks/:blockId/start-mine` | - | Begin mining a block: validates it's exposed (adjacent to an already-mined block, or in the first row), unmined, that the equipped tool is strong enough, and that energy remains. Returns the authoritative `duration` for the client's progress bar | 201, 400, 404, 409 |
| POST | `/api/sessions/:id/blocks/:blockId/complete-mine` | - | Claim the block once its server-validated duration has actually elapsed: deducts energy, credits money, marks it mined, and returns newly-exposed block ids. Also returns a top-level **`mapCleared: true`** if this was the last unmined block in the map's last row — this call doesn't end the session itself, it's a signal for the client to follow up with `PUT .../end` (see the note below) | 200, 400, 404, 409 |
| POST | `/api/sessions/:id/blocks/:blockId/cancel-mine` | - | Abandon the current in-progress mine with no penalty. Idempotent — calling it when nothing is active still succeeds | 200, 404, 409 |
| PUT | `/api/sessions/:id/end` | - | End the session: applies `money_multiplier`, resolves win/lose (quota days require meeting the quota, other days always win), updates run stats (money, XP, level, quota-day shop restock), and — if the map's last row is fully mined — applies the endBonus (see below). No body: `energyLeft`/`blocksMined`/`moneyCollected` are already a live ledger kept accurate by start-mine/complete-mine | 200, 400, 404, 409 |

**Session creation generates blocks**: the server uses the run's `seed`, current `daysSurvived`, and the map's `mineralRate` (plus any owned `mineral_rarity` upgrades) to deterministically populate `session_blocks` with block types and positions.

**Clearing a map's last row ends the dive and pays out an endBonus.** A map's blocks form `verticalScreens * screenHeight` rows; the last (deepest) row is the "floor". `complete-mine` flags this the moment it finishes the last unmined block in that row (`mapCleared: true` on its response), but doesn't end the session itself — the client is expected to follow up with `PUT .../end` once it sees that flag (see `endDive` in `js/map.js`). `PUT .../end` independently re-checks the same condition itself regardless of why it was called, so a floor clear is still honoured even if, say, the request that completed it never made it back and the session gets ended later for an unrelated reason (time/energy running out). If the last row turns out to be fully mined: the map's `endBonus` is added both to `run.bonus` (a permanent, growing total, applied in the same DB transaction as the rest of that dive's run updates) and to that dive's `moneyCollected` before the money multiplier is applied, so it's banked into `run.money` on top of everything else earned that dive. `PUT .../end`'s response doesn't echo this back as its own flag — only `complete-mine`'s `mapCleared` signals it, and the client already knows whether it triggered the end this way.

---

### Shop: `/api/shop`

Each run has its own shop catalogue seeded from the master `shop_templates`. Prices carry a per-run, per-day deterministic discount (seeded off the run's `seed` + current day); stock is re-randomised the same way each time a day is survived.

| Method | Route | Body | Description | Status Codes |
|---|---|---|---|---|
| GET | `/api/shop/items` | - | Get a run's shop catalogue with full item details, discounted prices, and stock. **`?runId=` is required**; `?search=` optionally filters by item name substring | 200, 400 |
| POST | `/api/shop/purchase` | `{ runId, shopItemId }` | Purchase an item: validates the run is active and has enough money (at the discounted price), that stock remains, and that tools/upgrades aren't already owned (they're one-time buys; consumables stack). Deducts money, decrements stock, adds to inventory, records a transaction | 201, 400, 404, 409 |
| POST | `/api/shop/items` *(admin)* | `{ itemId, price?, stock }` | List a new item in the shop template (applied to every currently-active run's catalogue too). `price` defaults to the item's base price | 201, 400, 404, 409 |
| PUT | `/api/shop/items/:id` *(admin)* | any subset of `{ price, stock }` | Update price or stock for one run's shop catalogue entry | 200, 400, 404 |

---

### Inventory: `/api/runs/:id/inventory`

Each run has one inventory that accumulates items purchased from the shop.

| Method | Route | Body | Description | Status Codes |
|---|---|---|---|---|
| GET | `/api/runs/:id/inventory` | - | Get the run's full inventory with item details | 200, 404 |
| POST | `/api/runs/:id/inventory/use` | `{ itemId, sessionId? }` | Use a consumable from inventory. Tools must be equipped via `PUT /api/runs/:id` instead, and upgrades apply automatically just by being owned — using either returns a 400. `sessionId` is required specifically for the two session-scoped consumables (`energy_restore`, `time_extend`), which write straight into that session's live `energyLeft`/`timeSpent`; every other consumable (e.g. `money_multiplier`) is run-scoped and ignores it. A stronger timed effect already active blocks a weaker one from overwriting it (409) | 200, 400, 404, 409 |
| DELETE | `/api/runs/:id/inventory/:itemId` *(admin)* | - | Remove an item from inventory | 204, 404 |

---

### Items: `/api/items`

Master item catalogue. All tools, consumables, and upgrades are defined here.

| Method | Route | Body | Description | Status Codes |
|---|---|---|---|---|
| GET | `/api/items` | - | Get all items. Supports filters (combine with AND): `?type=` (exact match), `?price=` (minimum price), `?isSingleUse=`, `?search=` (name substring, case-insensitive). Note: this list view doesn't include each item's `power` or `durationSeconds` fields — fetch `GET /api/items/:id` for those | 200 |
| GET | `/api/items/:id` | - | Get a single item by ID (full fields, including `power`) | 200, 404 |
| POST | `/api/items` *(admin)* | `{ name, type, description, effectType, effectValue, power?, isSingleUse, price }` | Create a new item. `power` (tool strength tier) defaults to 1 if omitted | 201, 400, 409 |
| PUT | `/api/items/:id` *(admin)* | any subset of `{ name, type, description, effectType, effectValue, power, isSingleUse, price, durationSeconds }` | Update item details | 200, 400, 404, 409 |
| DELETE | `/api/items/:id` *(admin)* | - | Delete an item, and clean up every transaction/inventory/shop-listing row that referenced it | 204, 404 |

---

### Maps: `/api/maps`

Master map catalogue. Each map defines its grid size, unlockable mineral tier (`blockLevel`), mining-speed/rarity modifier (`mineralRate`), and its `endBonus` (paid out on a full clear — see Sessions above).

| Method | Route | Body | Description | Status Codes |
|---|---|---|---|---|
| GET | `/api/maps` | - | Get all maps. Supports `?level=` to only show maps a run at that level is allowed to pick (`minLevel <= level`) | 200 |
| GET | `/api/maps/:id` | - | Get a single map by ID | 200, 404 |

---

### Blocks: `/api/blocks`

Master block/ore catalogue — the mineral types a map's blocks are generated from.

| Method | Route | Body | Description | Status Codes |
|---|---|---|---|---|
| GET | `/api/blocks` | - | Get all block types. Supports `?maxLevel=` to only return blocks a given map's `blockLevel` can actually spawn (`block.level <= maxLevel`) | 200 |

---

### Leaderboard: `/api/leaderboard`

| Method | Route | Body | Description | Status Codes |
|---|---|---|---|---|
| GET | `/api/leaderboard` | - | Top runs (active and finished), joined with username. `?limit=` (default 10) caps the results; `?sort=` picks the ranking column — `days` (default, `daysSurvived`), `blocks` (`totalBlocksMined`), or `money` (`lifetimeMoney`) | 200 |

---

## Assumptions & Design Decisions

**The server is authoritative for every part of a dive, not just the final tally.** Session creation generates and stores the block layout (`session_blocks`); each individual mine is validated server-side through `start-mine`/`complete-mine` (exposure, tool power, energy, and — via a timestamp comparison — that the mining duration actually elapsed); and ending a session (automatically on a full clear, or via `PUT .../end`) banks the results into the run inside a single DB transaction. The client's job is to render the grid and drive the countdown/animations, not to compute or report scores itself.

**Auth currently only covers Players and Runs.** `requireAuth` is wired up on the Players and Runs routes only — Sessions, Shop, Inventory, Items, Maps, Blocks, and Leaderboard accept requests with no token at all, and don't check that a session/run/shopItem/inventory id actually belongs to the caller. In practice this means, for example, that mining and shop actions aren't currently scoped to "your own" run beyond you needing to know its id. Worth knowing if extending this template with stricter access control.

**Quota system.** A money quota kicks in every 3 days (`DAYS_TILL_QUOTA`, exposed at `GET /api/config`). On a quota day, if the session's (multiplier-adjusted) `moneyCollected` doesn't meet its `quota`, the run ends (`isActive: false`); otherwise the quota amount is deducted from the payout. Non-quota days always advance to the next day regardless of how much was collected.

**Clearing a map's last row ends the dive early and pays an endBonus.** See the Sessions section above for the full mechanic. This is independent of, and stacks with, the quota system — a last-row clear on a quota day still needs to meet quota to count as a win, but a full clear on a normal day always wins anyway (since non-quota days always win).

**Per-run shop with per-day discounts.** Each run gets its own copy of the shop catalogue seeded from `shop_templates` when the run is created, so different runs can have different prices/stock. Both the discount applied to prices and the stock level are re-derived from a hash of the run's `seed` + current day, so they're deterministic but change as days pass — no separate "randomise" step or stored discount state.

**Deterministic block generation.** Block types per session are generated using the run's `seed`, `daysSurvived`, and block position index fed through a hash function, with rarity odds shifted by the map's `mineralRate` and any owned `mineral_rarity` upgrades. This makes maps reproducible from the same seed while still feeling random.

**Tools vs consumables vs upgrades.** Items have three types:
- `tool`: must be equipped on the run (`equippedToolId`) and affect `power` (which blocks it can mine) or `mining_speed`; they are not consumed
- `consumable`: applied via `POST /api/runs/:id/inventory/use`; either run-scoped and timed (e.g. `money_multiplier`, with a "stronger effect blocks a weaker one" stacking rule) or session-scoped and instant (`energy_restore`, `time_extend`)
- `upgrade`: permanently modify the run's effective stats just by being owned (e.g. `max_energy`, `vision`, `mineral_rarity`) — nothing to "use". Note `isSingleUse` is `false` on upgrade items (there's nothing to consume); the one-per-run restriction is a separate rule enforced at purchase time (`ALREADY_OWNED`, see Shop below), not the `isSingleUse` column

**Passwords are hashed.** Passwords are hashed with bcrypt (`passwordHash` column) before being stored — never saved as plain text.

**Player auth.** Players log in via `/api/auth/login` (or get a token immediately from `/api/auth/register`) and receive a JWT, sent as `Authorization: Bearer <token>` on subsequent requests. The `requireAuth` middleware verifies this token and identifies the logged-in player as `req.player`.

**Players can only manage their own account.** `PUT /api/players/:id`, `PUT /api/players/:id/password`, and `DELETE /api/players/:id` all check that the token's player matches `:id`, so one player can't edit or delete another player's account. `GET /api/players/:id` only returns the `email` field when you're looking up your own account — everyone else's profile omits it, and `GET /api/players` (the search/browse list) never includes email for anyone.

**Admin access.** Routes for creating/editing items and maps, managing the shop template/catalogue, correcting inventory, and directly creating a player (`POST /api/players`) require an `x-admin-key` header matching the `ADMIN_KEY` environment variable. This is separate from, and unrelated to, player login.

---

## Credits

Sprites and other visual assets used in this project were sourced from itch.io, under each creator's stated license terms:

| Asset | Creator | Source |
|---|---|---|
| Item icons | Gilonox | [glionox.itch.io/items16](https://glionox.itch.io/items16) |
| UI icons | Pixel Boy | [pixel-boy.itch.io/icon-godot-node](https://pixel-boy.itch.io/icon-godot-node) |
| Spaceship/map art | Disruptor | [disruptorart.itch.io/tiny-ships-free-spaceships](https://disruptorart.itch.io/tiny-ships-free-spaceships) |

See `src/frontend/images/maps/README.md`, `.../minerals/README.md`, and `.../mining/README.md` for the sprite-naming conventions these assets are dropped into.

**Money is tracked several ways.** `money` is the current spendable balance (goes up from mining and endBonus payouts, down from shop purchases and quota deductions). `lifetimeMoney` is a cumulative total that never decreases, used for leaderboard tiebreaking. `bonus` is a separate permanent total that only grows (never spent), incremented by a map's `endBonus` each time that map's last row is fully cleared, and banked into `money` the moment it grows.