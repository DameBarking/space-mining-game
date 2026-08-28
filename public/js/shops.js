let currentPlayerId = localStorage.getItem("playerId") || "";
let activeRunId = localStorage.getItem("activeRunId") || "";
let shopEntries = [];
let ownedItemIds = new Set();
let selectedCategory = "tool";
let searchQuery = "";
let searchDebounceTimer = null;
let allBlocks = [];

let currentRunMoney = 0;
const loadRunMoney = async () => {
    if (!activeRunId) return;
    try {
        const res = await fetch(`/api/runs/${activeRunId}`, {
            headers: authHeaders(),
        });
        if (!res.ok) return;
        const run = await res.json();
        currentRunMoney = run.money ?? 0;
        document.getElementById("run-money-badge").innerHTML =
            '<span class="btc">₿</span>' + currentRunMoney.toLocaleString();
    } catch {
    }
};

const loadOwnedItems = async () => {
    if (!activeRunId) return;
    try {
        const res = await fetch(
            `/api/runs/${encodeURIComponent(activeRunId)}/inventory`,
            { headers: authHeaders() },
        );
        if (!res.ok) return;
        const data = await res.json();
        ownedItemIds = new Set(
            (data.items || [])
                .filter((e) => e.item.type === "tool" || e.item.type === "upgrade")
                .map((e) => String(e.item.id)),
        );
    } catch {
    }
};

const CATEGORY_BG = {
    tool: "images/shop-tools.png",
    consumable: "images/shop-consumables.png",
    upgrade: "images/shop-upgrades.png",
};

const CATEGORY_LABEL = {
    tool: "TOOLS",
    consumable: "CONSUMABLES",
    upgrade: "UPGRADES",
};

const selectCategory = (category) => {
    selectedCategory = category;
    document.querySelectorAll(".category-btn").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.category === category);
    });
    document.getElementById("shop-building-img").src = CATEGORY_BG[category];
    document.getElementById("shelf-title").textContent =
        `▸ ${CATEGORY_LABEL[category]} FOR SALE`;
    hideTooltip();
    renderShelf();
};

const showToast = createToast("shop-toast", 2200);
const handleShopSearch = (value) => {
    clearTimeout(searchDebounceTimer);
    searchDebounceTimer = setTimeout(() => {
        searchQuery = value.trim();
        loadShop();
    }, 300);
};

const loadShop = async () => {
    const grid = document.getElementById("shelf-grid");
    const meta = document.getElementById("shelf-meta");

    if (!activeRunId) {
        grid.innerHTML =
            '<div class="shelf-empty">NO ACTIVE RUN. START ONE FROM THE MENU.</div>';
        meta.textContent = "NO RUN";
        return;
    }

    try {
        const url = searchQuery
            ? `/api/shop/items?runId=${encodeURIComponent(activeRunId)}&search=${encodeURIComponent(searchQuery)}`
            : `/api/shop/items?runId=${encodeURIComponent(activeRunId)}`;
        const res = await fetch(url, { headers: authHeaders() });
        if (!res.ok) throw new Error();
        shopEntries = await res.json();
        renderShelf();
    } catch {
        grid.innerHTML =
            '<div class="shelf-empty">FAILED TO LOAD SHOP.<br/>CHECK CONNECTION.</div>';
        meta.textContent = "ERR";
    }
};

const getShopEntryFlags = (entry) => {
    const { item } = entry;
    const isOwnable = item.type === "tool" || item.type === "upgrade";
    const owned = isOwnable && ownedItemIds.has(String(item.id));
    const outOfStock = entry.stock <= 0;
    const lowStock = entry.stock > 0 && entry.stock <= 3;
    return { isOwnable, owned, outOfStock, lowStock };
};

const renderShelf = () => {
    const grid = document.getElementById("shelf-grid");
    const meta = document.getElementById("shelf-meta");

    const entries = shopEntries.filter(
        (e) => e.item.type === selectedCategory,
    );

    meta.textContent = formatItemCount(entries.length);

    if (!entries.length) {
        grid.innerHTML = searchQuery
            ? `<div class="shelf-empty">NO ${CATEGORY_LABEL[selectedCategory]} MATCH “${escapeHtml(searchQuery)}”.<br/>TRY ANOTHER CATEGORY?</div>`
            : '<div class="shelf-empty">NOTHING IN STOCK HERE YET.</div>';
        return;
    }

    grid.innerHTML = entries
        .map((entry) => {
            const { item } = entry;
            const { isOwnable, owned, outOfStock, lowStock } = getShopEntryFlags(entry);

            return `
                <div class="item-card ${owned ? "owned" : outOfStock ? "out-of-stock" : ""}"
                     data-item-name="${escapeHtml(item.name)}"
                     data-discounted="${entry.isDiscounted ? "true" : "false"}"
                     onmouseenter="showTooltip(event, '${entry.id}')"
                     onmouseleave="scheduleHideTooltip()">
                    <img class="item-icon" src="${itemIconUrl(item)}"
                         alt="${escapeHtml(item.name)}"
                         data-item-name="${escapeHtml((item.name || "UNKNOWN").toUpperCase())}"
                         onerror="handleItemIconError(this)">

                    <div class="item-price-row">
                        <span class="item-price"><span class="btc">₿</span>${entry.price.toLocaleString()}</span>
                        ${
                            entry.isDiscounted
                                ? `<span class="item-price-original">₿${entry.basePrice.toLocaleString()}</span>`
                                : ""
                        }
                    </div>
                    ${
                        isOwnable
                            ? ""
                            : `<div class="item-stock ${lowStock ? "low" : ""}">
                                ${outOfStock ? "OUT OF STOCK" : `STOCK: ${entry.stock}`}
                               </div>`
                    }
                </div>
            `;
        })
        .join("");
};

const buildTooltipHTML = (entry) => {
    const { item } = entry;
    const { owned, outOfStock } = getShopEntryFlags(entry);
    return `
        <div class="tooltip-name">${(item.name || "UNKNOWN").toUpperCase()}</div>
        <div class="tooltip-type">${item.type.toUpperCase()}</div>
        <div class="tooltip-desc">${item.description || "No description available."}</div>
        <div class="tooltip-stats">
            <div class="tooltip-stat-row">
                <span class="tooltip-stat-key">EFFECT</span>
                <span class="tooltip-stat-val">${item.effectType} ${item.effectValue >= 0 ? "+" : ""}${item.effectValue}</span>
            </div>
            ${
                item.type === "tool"
                    ? `<div class="tooltip-stat-row wrap-row">
                        <span class="tooltip-stat-key">MINES</span>
                        <span class="tooltip-stat-val">${minableBlocksLabel(item.power)}</span>
                       </div>`
                    : ""
            }
            <div class="tooltip-stat-row">
                <span class="tooltip-stat-key">SINGLE USE</span>
                <span class="tooltip-stat-val">${item.isSingleUse ? "YES" : "NO"}</span>
            </div>
            ${
                entry.isDiscounted
                    ? `<div class="tooltip-stat-row">
                        <span class="tooltip-stat-key">DISCOUNT</span>
                        <span class="tooltip-stat-val">${Math.round(entry.discountPct * 100)}% OFF</span>
                       </div>`
                    : ""
            }
        </div>
        <button class="tooltip-buy-btn ${owned ? "owned" : ""}" ${owned || outOfStock ? "disabled" : ""}
                onclick="buyItem('${entry.id}')">
            ${owned ? "ALREADY BOUGHT" : outOfStock ? "OUT OF STOCK" : `BUY — ₿${entry.price.toLocaleString()}`}
        </button>
    `;
};

const showTooltip = makeShowTooltip(
    (entryId) => shopEntries.find((e) => String(e.id) === String(entryId)),
    buildTooltipHTML,
);

const buyItem = async (shopItemId) => {
    if (!activeRunId) return;
    try {
        const res = await fetch("/api/shop/purchase", {
            method: "POST",
            headers: authHeaders(),
            body: JSON.stringify({ runId: activeRunId, shopItemId }),
        });
        const data = await res.json();

        if (!res.ok) {
            showToast(data.error?.message || "Purchase failed.", true);
            return;
        }

        showToast("Purchased!");
        await Promise.all([loadShop(), loadRunMoney(), loadOwnedItems()]);
        renderShelf();
    } catch {
        showToast("Purchase failed. Check connection.", true);
    }
};

const init = async () => {
    if (!requireAuth()) return;

    document.getElementById("shop-building-img").src =
        CATEGORY_BG[selectedCategory];

    const player = await loadPlayer(currentPlayerId);
    if (!player) return;

    allBlocks = await loadBlockCatalogue();
    await Promise.all([loadShop(), loadRunMoney(), loadOwnedItems()]);
    renderShelf();
};

init();