# js/common

Shared frontend helpers used by more than one page. None of these are ES modules. they're plain scripts that declare global functions, loaded via ordinary `<script>` tags, in this order:

```html
<script src="js/background.js" defer></script>
<script src="js/common/api.js" defer></script>
<script src="js/common/layout.js" defer></script>   <!-- if needed -->
<script src="js/common/dock.js" defer></script>     <!-- if needed -->
<script src="js/common/tooltip.js" defer></script>  <!-- if needed -->
<script src="js/common/items.js" defer></script>    <!-- if needed -->
<script src="js/common/toast.js" defer></script>    <!-- if needed -->
<script src="js/common/runs.js" defer></script>     <!-- if needed -->
<script src="js/menu.js" defer></script>            <!-- the page's own script, last -->
```

Order matters: `defer` scripts run in source order, and the page's own script (which calls these shared functions) must load after them.

## Modules

| File          | Provides                                                                 | Used by                                              |
|---------------|---------------------------------------------------------------------------|-------------------------------------------------------|
| `api.js`      | `authHeaders()`, `requireAuth()`, `handleLogout()`, `loadPlayer(playerId)` | every logged-in page except `login.html`               |
| `layout.js`   | `updateClock()` (self-starting), `toggleNav()`, `formatDate(isoString, fallback)` | menu, account, users, history                   |
| `dock.js`     | `goToGame/Shop/Inventory()`, `openQuitModal/closeQuitModal/confirmQuit()`, `renderQuitModal()` (injects the quit-modal markup so it doesn't need to be pasted into every page) | game, shops, inventory, map |
| `tooltip.js`  | `showTooltipHTML()`, `scheduleHideTooltip()`, `cancelHideTooltip()`, `hideTooltip()`, `positionTooltip()`, `makeShowTooltip(findEntry, buildHTML)` | shops, inventory, map |
| `items.js`    | `itemIconUrl(item)`, `handleItemIconError(imgEl)`, `escapeHtml(str)`, `formatItemCount(count)`, `slugify(name)` (also used directly by `map.js` for mineral-map sprite paths), `renderItemGrid()`, `buildItemTooltipHTML()`, `makeEquipToolHandler()`, `makeUseItemHandler()` | shops, inventory, map |
| `toast.js`    | `createToast(elementId, durationMs)` — a factory each page calls once to build its own `showToast(message, isError)` | shops, inventory, map |
| `runs.js`     | `sortRunsByActiveThenDate()`, `renderRunTable()`, `renderInventory()`, `renderSessions()`, `loadRunDetail()` | menu, users, history                    |

## Notes on a couple of design choices

- **`dock.js`'s quit target is configurable.** Every gameplay page's "LEAVE" button returns to `menu.html`, except `map.html`, where leaving mid-dive intentionally returns to `game.html` (the mining session stays open server-side). Set `window.QUIT_TARGET = "game.html";` in a page's own script *before* `dock.js` loads to override the default. See `map.html` / the top of `map.js`.

- **`tooltip.js` only owns the generic show/hide/position mechanics.** What actually goes *inside* the tooltip differs between the shop (price, category) and inventory (quantity, equipped state). That part stays as a small `showTooltip(evt, entryId)` in each page's own script, built via `makeShowTooltip()` and calling `showTooltipHTML(html, rect)` from here.

- **`items.js`, `toast.js`, and `tooltip.js` all exist for the same three pages (shops, inventory, map)**. They used to be copy-pasted into each page's own script (item-sprite/escaping helpers, the toast factory, and the tooltip show/hide mechanics respectively) and were split out once the third copy showed up. `runs.js`'s `loadRunDetail(runId, runsForNumbering)` takes the run list as a parameter rather than reading a shared global, since `users.js` and `history.js` each keep their own array of runs in state (a searched player's runs vs. the viewer's own runs), passing it in keeps the module free of assumptions about page-specific state.