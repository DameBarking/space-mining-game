let currentPlayerId = localStorage.getItem("playerId") || "";
let activeRunId = localStorage.getItem("activeRunId") || "";
let inventoryEntries = [];
let currentRun = null;
let selectedCategory = "all";
let allBlocks = [];

const loadRun = async () => {
    if (!activeRunId) return;
    try {
        const res = await fetch(`/api/runs/${activeRunId}`, {
            headers: authHeaders(),
        });
        if (!res.ok) return;
        currentRun = await res.json();
        document.getElementById("run-money-badge").innerHTML =
            '<span class="btc">₿</span>' +
            (currentRun.money ?? 0).toLocaleString();
    } catch {
    }
};

const showToast = createToast("shop-toast", 2200);

const selectCategory = (category) => {
    selectedCategory = category;
    document.querySelectorAll(".inv-filter-btn").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.category === category);
    });
    hideTooltip();
    renderGrid();
};

const loadInventory = async () => {
    const grid = document.getElementById("inventory-grid");
    const meta = document.getElementById("inventory-meta");

    if (!activeRunId) {
        grid.innerHTML =
            '<div class="inv-empty">NO ACTIVE RUN. START ONE FROM THE MENU.</div>';
        meta.textContent = "NO RUN";
        return;
    }

    try {
        const res = await fetch(
            `/api/runs/${encodeURIComponent(activeRunId)}/inventory`,
            { headers: authHeaders() },
        );
        if (!res.ok) throw new Error();
        const data = await res.json();
        inventoryEntries = data.items || [];
        renderGrid();
    } catch {
        grid.innerHTML =
            '<div class="inv-empty">FAILED TO LOAD INVENTORY.<br/>CHECK CONNECTION.</div>';
        meta.textContent = "ERR";
    }
};

const renderGrid = () => {
    const grid = document.getElementById("inventory-grid");
    const meta = document.getElementById("inventory-meta");

    const entries =
        selectedCategory === "all"
            ? inventoryEntries
            : inventoryEntries.filter(
                  (e) => e.item.type === selectedCategory,
              );

    meta.textContent = formatItemCount(entries.length);

    renderItemGrid(grid, entries, {
        equippedToolId: currentRun?.equippedToolId,
        tooltipHandler: "showTooltip",
        emptyHtml: '<div class="inv-empty">NOTHING HERE YET. VISIT THE SHOP.</div>',
    });
};

const buildTooltipHTML = (entry) =>
    buildItemTooltipHTML(entry, {
        equippedToolId: currentRun?.equippedToolId,
        actionHandler: "handleItemAction",
        showSingleUse: true,
        getMinesLabel: minableBlocksLabel,
        toolOnlyAction: true,
    });

const showTooltip = makeShowTooltip(
    (entryId) => inventoryEntries.find((e) => String(e.id) === String(entryId)),
    buildTooltipHTML,
);

const handleItemAction = async (entryId, itemId, isTool) => {
    if (!isTool) return;
    await equipTool(itemId);
};

const equipTool = makeEquipToolHandler({
    activeRunId: () => activeRunId,
    showToast,
    hideTooltip,
    beforeToast: async (itemId) => {
        if (currentRun) currentRun.equippedToolId = itemId;
    },
    afterToast: () => Promise.all([loadInventory(), loadRun()]),
});

const init = async () => {
    if (!requireAuth()) return;

    const player = await loadPlayer(currentPlayerId);
    if (!player) return; 

    allBlocks = await loadBlockCatalogue();
    await Promise.all([loadInventory(), loadRun()]);
};

init();
