const ENERGY_DRAIN_PER_SEC = 1;
const MINING_STAGES = 7;
const LOADING_MIN_MS = 500;

const ROW_BUILD_BATCH = 22;
const SCROLL_BUILD_MARGIN_PX = 600;

window.QUIT_TARGET = "game.html";

const activeRunId = localStorage.getItem("activeRunId") || "";
const requestedMapId = new URLSearchParams(window.location.search).get("mapId");
const requestedViewSessionId = new URLSearchParams(window.location.search).get(
    "viewSessionId",
);

const openModal = (id) => document.getElementById(id).classList.add("open");
const closeModal = (id) => document.getElementById(id).classList.remove("open");

const showFatalError = (message) => {
    document.getElementById("error-modal-body").textContent = message;
    openModal("error-overlay");
};
document.getElementById("error-back-btn").addEventListener("click", () => {
    window.location.href = "game.html";
});

let run = null;
let map = null;
let session = null;
let toolPower = 1;
let energyLeft = 0;
let displayEnergyLeft = 0;
let timeLeft = 0;
let blocksMined = 0;
let moneyCollected = 0;
const blockIdToKey = new Map();

let mapInventoryEntries = [];
let inventoryModalOpen = false;
const grid = new Map();
let gridColumns = 0;
let gridRows = 0;
let builtRows = 0;

let activeMining = null;
let completingKey = null;
let miningRequestInFlight = null;
let startMineAbortKey = null;
let rafHandle = null;
let sessionEnded = false;
let activeBuff = null;
let lastUsedItem = null;
let viewOnly = false;

const waitForTransitionEnd = (el) =>
    new Promise((resolve) => {
        const handler = (event) => {
            if (event.target !== el) return;
            el.removeEventListener("transitionend", handler);
            resolve();
        };
        el.addEventListener("transitionend", handler);
    });

const playCoverDown = async () => {
    const cover = document.getElementById("loading-cover");
    const minDelay = new Promise((resolve) =>
        setTimeout(resolve, LOADING_MIN_MS),
    );
    const transition = waitForTransitionEnd(cover);
    cover.classList.add("cover-down");
    await Promise.all([minDelay, transition]);
};

const playCoverAway = async () => {
    const cover = document.getElementById("loading-cover");
    const transition = waitForTransitionEnd(cover);
    cover.classList.add("cover-away");
    await transition;
    document.getElementById("loading-overlay").style.display = "none";
};

const showToast = createToast("mine-toast", 1800);

const formatTime = (totalSeconds) => {
    const s = Math.max(0, Math.ceil(totalSeconds));
    const mm = String(Math.floor(s / 60)).padStart(2, "0");
    const ss = String(s % 60).padStart(2, "0");
    return `${mm}:${ss}`;
};

const renderHud = () => {
    document.getElementById("hud-timer").textContent = viewOnly
        ? "VIEW"
        : formatTime(timeLeft);
    document.getElementById("hud-day").textContent = session?.dayNumber ?? "-";
    const energyDisplay = Math.max(0, Math.round(displayEnergyLeft));
    document.getElementById("hud-energy").textContent = energyDisplay;
    const maxEnergy = run?.maxEnergy || 1;
    const energyPct = Math.max(
        0,
        Math.min(100, (displayEnergyLeft / maxEnergy) * 100),
    );
    document.getElementById("hud-energy-fill").style.width = `${energyPct}%`;
    document.getElementById("hud-money").textContent = `${moneyCollected}`;
    document.getElementById("hud-blocks").textContent = blocksMined;
    renderBuffIndicator();
};

const renderBuffIndicator = () => {
    const el = document.getElementById("hud-buff");
    if (!activeBuff) {
        el.style.display = "none";
        return;
    }

    const remaining =
        (new Date(activeBuff.expiresAt).getTime() - Date.now()) / 1000;
    if (remaining <= 0) {
        activeBuff = null;
        el.style.display = "none";
        return;
    }

    el.style.display = "flex";
    document.getElementById("hud-buff-timer").textContent =
        formatTime(remaining);

    const icon = document.getElementById("hud-buff-icon");
    const iconSrc = itemIconUrl(activeBuff.item);
    if (icon.src !== new URL(iconSrc, window.location.href).href) {
        icon.src = iconSrc;
        icon.dataset.itemName = (activeBuff.item.name || "BUFF").toUpperCase();
        icon.alt = activeBuff.item.name || "";
        icon.title = `${activeBuff.item.name} active`;
    }
};

const stoneSpriteUrl = () => `images/maps/${slugify(map.name)}/stone.png`;
const mineralSpriteUrl = (mineralType) =>
    `images/minerals/${mineralType.toLowerCase()}.png`;
const miningStageUrl = (stage) => `images/mining/stage-${stage}.png`;

const computeTimeLeft = () => {
    if (!session || session.endTime) return 0;
    const elapsedSeconds =
        (Date.now() - new Date(session.startTime).getTime()) / 1000;
    return Math.max(0, session.timeSpent - elapsedSeconds);
};

const applySessionState = (stateResult) => {
    session = stateResult.session;
    populateGridFromBlocks(stateResult.blocks);

    energyLeft = session.energyLeft;
    displayEnergyLeft = energyLeft;
    timeLeft = computeTimeLeft();
    blocksMined = session.blocksMined;
    moneyCollected = session.moneyCollected;
    activeMining = null;
    if (stateResult.activeMining) {
        const key = blockIdToKey.get(stateResult.activeMining.sessionBlockId);
        if (key) {
            activeMining = {
                key,
                startedAtMs: new Date(
                    stateResult.activeMining.startedAt,
                ).getTime(),
                duration: stateResult.activeMining.duration,
            };
            const state = grid.get(key);
            if (state) refreshBlockClasses(state);
        }
    }

    renderHud();
};

const fetchSessionState = async (sessionId) => {
    const res = await fetch(`/api/sessions/${sessionId}/state`, {
        headers: authHeaders(),
    });
    if (!res.ok) throw new Error("Could not load this session's live state.");
    return res.json();
};

const loadEquippedTool = async () => {
    toolPower = 1;
    if (!run.equippedToolId) return;
    try {
        const res = await fetch(`/api/items/${run.equippedToolId}`, {
            headers: authHeaders(),
        });
        if (!res.ok) return;
        const item = await res.json();
        if (item.power > 0) {
            toolPower = item.power;
        }
    } catch {
    }
};

const populateGridFromBlocks = (sessionBlocksList) => {
    gridColumns = map.screenWidth;
    gridRows = Math.max(1, Math.ceil(sessionBlocksList.length / gridColumns));

    grid.clear();
    blockIdToKey.clear();
    for (const block of sessionBlocksList) {
        const key = `${block.positionX},${block.positionY}`;
        const mined = Boolean(block.isMined);
        grid.set(key, {
            x: block.positionX,
            y: block.positionY,
            block,
            mined,
            minable: block.positionY === 0 || mined,
            el: null,
            lastMiningStage: null,
        });
        blockIdToKey.set(block.id, key);
    }

    for (const state of grid.values()) {
        if (state.mined) revealNeighbours(state.x, state.y);
    }
};

const findActiveSession = async () => {
    const res = await fetch(`/api/runs/${activeRunId}/sessions`, {
        headers: authHeaders(),
    });
    if (!res.ok) return null;
    const sessions = await res.json();
    return sessions.find((s) => !s.endTime) || null;
};

const startSessionFlow = async () => {
    if (!activeRunId || !requestedMapId) {
        showFatalError(
            "No run or map selected. Please head back and pick a map.",
        );
        return false;
    }

    const runRes = await fetch(`/api/runs/${activeRunId}`, {
        headers: authHeaders(),
    });
    if (!runRes.ok) {
        showFatalError("Could not load your run.");
        return false;
    }
    run = await runRes.json();

    const createRes = await fetch(`/api/runs/${activeRunId}/sessions`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ mapId: requestedMapId }),
    });

    let activeSessionId;
    let sessionMapId;

    if (createRes.status === 201) {
        const created = await createRes.json();
        activeSessionId = created.id;
        sessionMapId = requestedMapId;
    } else {
        const body = await createRes.json().catch(() => ({}));
        const message = body?.error?.message || "";
        if (!message.toLowerCase().includes("already an active session")) {
            showFatalError(message || "Could not start a mining session.");
            return false;
        }
        const activeSession = await findActiveSession();
        if (!activeSession) {
            showFatalError(
                "Session conflict, but no active session could be found.",
            );
            return false;
        }
        activeSessionId = activeSession.id;
        sessionMapId = activeSession.mapId;
    }

    const mapRes = await fetch(`/api/maps/${sessionMapId}`, {
        headers: authHeaders(),
    });
    if (!mapRes.ok) {
        showFatalError("Could not load this map's details.");
        return false;
    }
    map = await mapRes.json();

    const stateResult = await fetchSessionState(activeSessionId);
    applySessionState(stateResult);
    await loadEquippedTool();
    if (energyLeft <= 0 || timeLeft <= 0) {
        await endDive(energyLeft <= 0 ? "energy" : "time");
        return false;
    }

    return true;
};

const startViewOnlyFlow = async () => {
    const runRes = await fetch(`/api/runs/${activeRunId}`, {
        headers: authHeaders(),
    });
    if (!runRes.ok) {
        showFatalError("Could not load your run.");
        return false;
    }
    run = await runRes.json();

    viewOnly = true;

    const stateResult = await fetchSessionState(requestedViewSessionId);
    session = stateResult.session;

    const mapRes = await fetch(`/api/maps/${session.mapId}`, {
        headers: authHeaders(),
    });
    if (!mapRes.ok) {
        showFatalError("Could not load the map for that session.");
        return false;
    }
    map = await mapRes.json();

    populateGridFromBlocks(stateResult.blocks);
    energyLeft = session.energyLeft ?? 0;
    displayEnergyLeft = energyLeft;
    timeLeft = 0;
    blocksMined = session.blocksMined ?? 0;
    moneyCollected = session.moneyCollected ?? 0;

    return true;
};

const enterViewOnlyUI = () => {
    document.querySelector(".mine-app").classList.add("view-only");

    const inventoryBtn = document.getElementById("inventory-btn");
    if (inventoryBtn) inventoryBtn.style.display = "none";

    const quitBtn = document.getElementById("quit-btn");
    if (quitBtn) {
        quitBtn.onclick = (event) => {
            event.stopPropagation();
            window.location.href = "game.html";
        };
        const label = quitBtn.querySelector(".float-btn-label");
        if (label) label.textContent = "BACK";
    }

    const banner = document.getElementById("view-only-banner");
    if (banner) banner.style.display = "flex";
};

const buildBlockElement = (state) => {
    const el = document.createElement("div");
    el.className = "block is-locked";
    el.dataset.key = `${state.x},${state.y}`;
    el.style.gridColumn = String(state.x + 1);
    el.style.gridRow = String(state.y + 1);

    const isMineral = state.block.mineralType.toLowerCase() !== "stone";
    if (isMineral) el.classList.add("is-mineral");
    if (state.y === gridRows - 1) el.classList.add("is-last-layer");

    const base = document.createElement("img");
    base.className = "block-base";
    base.alt = "";
    base.src = stoneSpriteUrl();
    base.addEventListener("error", () => {
        console.warn(`Missing stone sprite: ${base.src}`);
    });
    el.appendChild(base);

    if (isMineral) {
        const mineral = document.createElement("img");
        mineral.className = "block-mineral";
        mineral.alt = state.block.mineralType;
        mineral.src = mineralSpriteUrl(state.block.mineralType);
        mineral.addEventListener("error", () => {
            console.warn(`Missing mineral sprite: ${mineral.src}`);
        });
        el.appendChild(mineral);
        state.mineralEl = mineral;
    }

    const progress = document.createElement("img");
    progress.className = "block-progress";
    progress.alt = "";
    progress.src = miningStageUrl(1);
    el.appendChild(progress);

    el.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        startMining(state.x, state.y);
    });
    el.addEventListener("pointerup", () => stopMining(state.x, state.y));
    el.addEventListener("pointerleave", () => stopMining(state.x, state.y));
    el.addEventListener("pointercancel", () => stopMining(state.x, state.y));

    return el;
};

const refreshBlockClasses = (state) => {
    if (!state.el) return;

    state.el.classList.toggle("is-locked", !state.minable && !state.mined);
    state.el.classList.toggle("is-mined", state.mined);
    state.el.classList.toggle(
        "is-mining",
        activeMining?.key === `${state.x},${state.y}`,
    );
    state.el.classList.toggle(
        "is-too-weak",
        state.minable && !state.mined && state.block.requiredPower > toolPower,
    );
    if (state.mineralEl) {
        state.mineralEl.style.display =
            state.minable && !state.mined ? "block" : "none";
    }
};

const refreshAllBlockClasses = () => {
    for (const state of grid.values()) {
        if (state.el) refreshBlockClasses(state);
    }
};

const buildGrid = () => {
    const gridEl = document.getElementById("mine-grid");
    gridEl.innerHTML = "";
    gridEl.style.gridTemplateColumns = `repeat(${gridColumns}, 1fr)`;
    builtRows = 0;
    buildNextRowBatch();
    buildMoreRowsIfNeeded();
};

const buildNextRowBatch = () => {
    if (builtRows >= gridRows) return false;

    const gridEl = document.getElementById("mine-grid");
    const fragment = document.createDocumentFragment();
    const targetRow = Math.min(gridRows, builtRows + ROW_BUILD_BATCH);

    for (let y = builtRows; y < targetRow; y++) {
        for (let x = 0; x < gridColumns; x++) {
            const state = grid.get(`${x},${y}`);
            if (!state) continue;
            state.el = buildBlockElement(state);
            refreshBlockClasses(state);
            fragment.appendChild(state.el);
        }
    }

    gridEl.appendChild(fragment);
    builtRows = targetRow;
    return true;
};

const buildMoreRowsIfNeeded = () => {
    const scroller = document.getElementById("mine-scroller");
    while (builtRows < gridRows) {
        const distanceFromBottom =
            scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight;
        if (distanceFromBottom > SCROLL_BUILD_MARGIN_PX) break;
        if (!buildNextRowBatch()) break;
    }
};

document
    .getElementById("mine-scroller")
    .addEventListener("scroll", buildMoreRowsIfNeeded);

const NEIGHBOUR_OFFSETS = [
    [0, -1],
    [0, 1],
    [-1, 0],
    [1, 0],
];

const revealNeighbours = (x, y) => {
    const depth = 1 + (session?.visionBonus ?? 0);
    let frontier = [[x, y]];
    const visited = new Set([`${x},${y}`]);

    for (let layer = 0; layer < depth; layer++) {
        const nextFrontier = [];
        for (const [fx, fy] of frontier) {
            for (const [dx, dy] of NEIGHBOUR_OFFSETS) {
                const nx = fx + dx;
                const ny = fy + dy;
                const nkey = `${nx},${ny}`;
                if (visited.has(nkey)) continue;
                visited.add(nkey);

                const neighbour = grid.get(nkey);
                if (!neighbour) continue;

                if (!neighbour.mined && !neighbour.minable) {
                    neighbour.minable = true;
                    refreshBlockClasses(neighbour);
                }
                nextFrontier.push([nx, ny]);
            }
        }
        frontier = nextFrontier;
    }
};

const startMining = async (x, y) => {
    if (viewOnly || sessionEnded || activeMining || miningRequestInFlight)
        return;
    const key = `${x},${y}`;
    const state = grid.get(key);
    if (!state || state.mined || !state.minable) return;

    if (state.block.requiredPower > toolPower) {
        showToast(
            `Needs a stronger tool to mine ${state.block.mineralType}`,
            true,
        );
        return;
    }

    miningRequestInFlight = key;
    try {
        const res = await fetch(
            `/api/sessions/${session.id}/blocks/${state.block.id}/start-mine`,
            { method: "POST", headers: authHeaders() },
        );
        const data = await res.json();
        miningRequestInFlight = null;

        if (!res.ok) {
            showToast(data.error?.message || "Couldn't start mining.", true);
            return;
        }

        if (startMineAbortKey === key) {
            startMineAbortKey = null;
            fetch(
                `/api/sessions/${session.id}/blocks/${state.block.id}/cancel-mine`,
                {
                    method: "POST",
                    headers: authHeaders(),
                },
            ).catch(() => {});
            return;
        }

        activeMining = {
            key,
            startedAtMs: new Date(data.startedAt).getTime(),
            duration: data.duration,
        };
        refreshBlockClasses(state);
    } catch {
        miningRequestInFlight = null;
        showToast("Couldn't start mining. Check connection.", true);
    }
};

const cancelMining = () => {
    if (!activeMining) return;
    const { key } = activeMining;
    const state = grid.get(key);
    activeMining = null;

    if (state) {
        refreshBlockClasses(state);
        state.lastMiningStage = 1;
        if (state.el)
            state.el.querySelector(".block-progress").src = miningStageUrl(1);

        fetch(
            `/api/sessions/${session.id}/blocks/${state.block.id}/cancel-mine`,
            {
                method: "POST",
                headers: authHeaders(),
            },
        ).catch(() => {});
    }
};

const stopMining = (x, y) => {
    const key = `${x},${y}`;
    if (miningRequestInFlight === key) {
        startMineAbortKey = key;
        return;
    }
    if (!activeMining || activeMining.key !== key) return;
    cancelMining();
};

const MONEY_PER_PARTICLE = 5;

const spawnMoneyParticles = (state) => {
    if (!state.el) return;
    const value = state.block.value;
    if (value <= 0) return;
    const count = Math.max(1, Math.floor(value / MONEY_PER_PARTICLE));

    const gridEl = document.getElementById("mine-grid");
    const blockLeft = state.el.offsetLeft;
    const blockTop = state.el.offsetTop;
    const blockSize = state.el.offsetWidth;

    for (let i = 0; i < count; i++) {
        const particle = document.createElement("img");
        particle.src = "images/map-money.png";
        particle.alt = "";
        particle.className = "money-particle";
        particle.style.left = `${blockLeft + Math.random() * blockSize}px`;
        particle.style.top = `${blockTop + Math.random() * blockSize}px`;
        particle.addEventListener("error", () => particle.remove());
        particle.addEventListener("animationend", () => particle.remove());
        gridEl.appendChild(particle);
    }
};

const completeMining = async () => {
    if (!activeMining) return;
    const { key } = activeMining;
    const state = grid.get(key);
    activeMining = null;
    completingKey = key;
    if (state) refreshBlockClasses(state);

    if (!state) {
        completingKey = null;
        return;
    }

    try {
        const res = await fetch(
            `/api/sessions/${session.id}/blocks/${state.block.id}/complete-mine`,
            { method: "POST", headers: authHeaders() },
        );
        const data = await res.json();
        completingKey = null;

        if (!res.ok) {
            showToast(data.error?.message || "Mining failed, try again.", true);
            state.lastMiningStage = 1;
            if (state.el)
                state.el.querySelector(".block-progress").src =
                    miningStageUrl(1);
            return;
        }

        state.mined = true;
        energyLeft = data.energyLeft;
        displayEnergyLeft = energyLeft;
        blocksMined = data.blocksMined;
        moneyCollected = data.moneyCollected;
        refreshBlockClasses(state);
        spawnMoneyParticles(state);

        for (const revealedId of data.revealedBlockIds) {
            const revealedKey = blockIdToKey.get(revealedId);
            const revealed = revealedKey ? grid.get(revealedKey) : null;
            if (revealed && !revealed.mined && !revealed.minable) {
                revealed.minable = true;
                refreshBlockClasses(revealed);
            }
        }

        renderHud();
        if (data.mapCleared) endDive("complete");
        else if (energyLeft <= 0) endDive("energy");
    } catch {
        completingKey = null;
        showToast("Mining failed. Check connection.", true);
        state.lastMiningStage = 1;
        if (state.el)
            state.el.querySelector(".block-progress").src = miningStageUrl(1);
    }
};

const tick = () => {
    if (sessionEnded) return;

    timeLeft = computeTimeLeft();

    if (activeMining && completingKey === null) {
        const elapsedSeconds = (Date.now() - activeMining.startedAtMs) / 1000;
        const state = grid.get(activeMining.key);
        if (state?.el) {
            const progress = Math.min(
                1,
                elapsedSeconds / activeMining.duration,
            );
            const stage = Math.max(
                1,
                Math.min(MINING_STAGES, Math.ceil(progress * MINING_STAGES)),
            );

            if (state.lastMiningStage !== stage) {
                state.lastMiningStage = stage;
                state.el.querySelector(".block-progress").src =
                    miningStageUrl(stage);
            }
        }

        const predictedCost =
            Math.min(elapsedSeconds, activeMining.duration) *
            ENERGY_DRAIN_PER_SEC;
        displayEnergyLeft = Math.max(0, energyLeft - predictedCost);

        if (elapsedSeconds >= activeMining.duration) {
            completeMining();
        }
    } else {
        displayEnergyLeft = energyLeft;
    }

    renderHud();

    if (timeLeft <= 0) {
        timeLeft = 0;
        cancelMining();
        renderHud();
        endDive("time");
        return;
    }

    rafHandle = requestAnimationFrame(tick);
};

const startLoop = () => {
    rafHandle = requestAnimationFrame(tick);
};

const stopLoop = () => {
    if (rafHandle) cancelAnimationFrame(rafHandle);
    rafHandle = null;
};

const endDive = async (reason) => {
    if (sessionEnded) return;
    sessionEnded = true;
    stopLoop();
    if (activeMining) cancelMining();

    try {
        const res = await fetch(`/api/sessions/${session.id}/end`, {
            method: "PUT",
            headers: authHeaders(),
        });
        const result = await res.json().catch(() => null);
        const win = result?.updatedSession?.win ?? true;
        const finalMoney =
            result?.updatedSession?.moneyCollected ?? moneyCollected;
        const finalBlocks = result?.updatedSession?.blocksMined ?? blocksMined;
        const finalEnergy = result?.updatedSession?.energyLeft ?? energyLeft;
        const moneyMultiplierApplied = result?.moneyMultiplierApplied ?? 1;
        const moneyFromMining = Math.round(
            moneyCollected * moneyMultiplierApplied,
        );
        const lastRowBonus = finalMoney - moneyFromMining;

        document.getElementById("results-title").textContent =
            reason === "energy"
                ? "OUT OF ENERGY"
                : !win
                  ? "QUOTA MISSED"
                  : reason === "complete"
                    ? "MAP CLEARED!"
                    : "DIVE COMPLETE";
        document.getElementById("results-blocks").textContent = finalBlocks;
        document.getElementById("results-money").textContent =
            `${moneyFromMining}`;
        const bonusEl = document.getElementById("results-money-bonus");
        if (lastRowBonus > 0) {
            bonusEl.textContent = `+${lastRowBonus}`;
            bonusEl.style.display = "";
        } else {
            bonusEl.textContent = "";
            bonusEl.style.display = "none";
        }
        document.getElementById("results-energy").textContent = Math.max(
            0,
            Math.round(finalEnergy),
        );
    } catch {
        document.getElementById("results-title").textContent = "DIVE COMPLETE";
        document.getElementById("results-blocks").textContent = blocksMined;
        document.getElementById("results-money").textContent =
            `${moneyCollected}`;
        const bonusEl = document.getElementById("results-money-bonus");
        bonusEl.textContent = "";
        bonusEl.style.display = "none";
        document.getElementById("results-energy").textContent = Math.max(
            0,
            Math.round(energyLeft),
        );
    }

    openModal("results-overlay");
};

document.getElementById("results-back-btn").addEventListener("click", () => {
    window.location.href = "game.html";
});

const loadMapInventory = async () => {
    const gridEl = document.getElementById("map-inventory-grid");
    try {
        const res = await fetch(
            `/api/runs/${encodeURIComponent(activeRunId)}/inventory`,
            { headers: authHeaders() },
        );
        if (!res.ok) throw new Error();
        const data = await res.json();
        mapInventoryEntries = data.items || [];
        renderMapInventoryGrid();
    } catch {
        gridEl.innerHTML =
            '<div class="inv-empty">FAILED TO LOAD INVENTORY.<br/>CHECK CONNECTION.</div>';
    }
};

const renderMapInventoryGrid = () => {
    const gridEl = document.getElementById("map-inventory-grid");

    renderItemGrid(gridEl, mapInventoryEntries, {
        equippedToolId: run?.equippedToolId,
        tooltipHandler: "showMapTooltip",
        cardClickHandler: "handleMapCardClick",
        emptyHtml:
            '<div class="inv-empty">NOTHING HERE YET. VISIT THE SHOP BETWEEN DIVES.</div>',
    });
};

const buildMapTooltipHTML = (entry) =>
    buildItemTooltipHTML(entry, {
        equippedToolId: run?.equippedToolId,
        hideAction: true,
    });

const showMapTooltip = (evt, entryId) => {
    const entry = mapInventoryEntries.find(
        (e) => String(e.id) === String(entryId),
    );
    if (!entry) return;
    showTooltipHTML(
        buildMapTooltipHTML(entry),
        evt.currentTarget.getBoundingClientRect(),
    );
};

const handleMapCardClick = async (event, entryId, itemId, itemType) => {
    const entry = mapInventoryEntries.find(
        (e) => String(e.id) === String(entryId),
    );
    if (!entry) return;

    if (itemType === "tool") {
        if (String(run?.equippedToolId) === String(itemId)) return;
        await equipToolInDive(itemId);
    } else if (itemType === "consumable") {
        lastUsedItem = entry.item;
        await useItemInDive(itemId);
    }
};

const equipToolInDive = makeEquipToolHandler({
    activeRunId: () => activeRunId,
    showToast,
    hideTooltip,
    beforeToast: async (itemId) => {
        run.equippedToolId = itemId;
        await loadEquippedTool();
        refreshAllBlockClasses();
    },
    afterToast: () => Promise.all([loadMapInventory(), loadRun()]),
});

const useItemInDive = makeUseItemHandler({
    activeRunId: () => activeRunId,
    showToast,
    hideTooltip,
    extraBody: () => ({ sessionId: session?.id }),
    beforeFetch: () => run?.maxEnergy ?? 0,
    beforeToast: async (data, previousMaxEnergy) => {
        if (data.energyLeft !== undefined) {
            energyLeft = data.energyLeft;
            displayEnergyLeft = energyLeft;
            renderHud();
        }
        if (data.timeSpent !== undefined) {
            session.timeSpent = data.timeSpent;
            timeLeft = computeTimeLeft();
            renderHud();
        }
        if (data.expiresAt && lastUsedItem) {
            activeBuff = { item: lastUsedItem, expiresAt: data.expiresAt };
            renderHud();
        }

        await loadRun();
        const gained =
            (run?.maxEnergy ?? previousMaxEnergy) - previousMaxEnergy;
        if (gained > 0) {
            energyLeft += gained;
            displayEnergyLeft = energyLeft;
            renderHud();
        }
    },
    afterToast: () => loadMapInventory(),
});

const loadRun = async () => {
    if (!activeRunId) return;
    try {
        const res = await fetch(`/api/runs/${activeRunId}`, {
            headers: authHeaders(),
        });
        if (!res.ok) return;
        const updated = await res.json();
        Object.assign(run, updated);
    } catch {
    }
};

const openInventoryModal = () => {
    inventoryModalOpen = true;
    document.getElementById("inventory-overlay").classList.add("open");
    loadMapInventory();
};

const closeInventoryModal = () => {
    inventoryModalOpen = false;
    document.getElementById("inventory-overlay").classList.remove("open");
    hideTooltip();
};

document.addEventListener("keydown", (event) => {
    if (event.key?.toLowerCase() !== "m") return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (viewOnly) return;
    if (document.getElementById("quit-overlay")?.classList.contains("open"))
        return;

    event.preventDefault();
    if (inventoryModalOpen) {
        closeInventoryModal();
    } else {
        openInventoryModal();
    }
});

const init = async () => {
    if (!requireAuth()) return;

    await playCoverDown();

    let ready = false;
    try {
        ready = requestedViewSessionId
            ? await startViewOnlyFlow()
            : await startSessionFlow();
    } catch (err) {
        showFatalError(
            err.message || "Something went wrong starting this dive.",
        );
        ready = false;
    }

    if (!ready) return;

    if (viewOnly) enterViewOnlyUI();

    buildGrid();
    renderHud();
    await playCoverAway();
    if (!viewOnly) startLoop();
};

init();