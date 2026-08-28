let DAYS_TILL_QUOTA = 4;
let currentPlayerId = localStorage.getItem("playerId") || "";
let activeRunId = localStorage.getItem("activeRunId") || "";
let currentRun = null;

const loadRun = async () => {
    if (!activeRunId) {
        document.getElementById("run-updated").textContent = "NO RUN";
        return;
    }
    try {
        const res = await fetch(`/api/runs/${activeRunId}`, {
            headers: authHeaders(),
        });
        if (!res.ok) {
            document.getElementById("run-updated").textContent = "ERR";
            return;
        }
        currentRun = await res.json();
        renderRunStats(currentRun);
        document.getElementById("run-updated").textContent = "LIVE";
    } catch {
        document.getElementById("run-updated").textContent = "ERR";
    }
};

const resolveToolName = async (toolId) => {
    if (!toolId) return "NONE";
    try {
        const res = await fetch(`/api/items/${toolId}`, {
            headers: authHeaders(),
        });
        if (!res.ok) return toolId;
        const item = await res.json();
        return (item.name || toolId).toUpperCase();
    } catch {
        return toolId;
    }
};

const renderRunStats = async (run) => {
    const day = run.daysSurvived ?? 0;
    document.getElementById("stat-day").textContent = day;
    document.getElementById("stat-level").textContent = run.level ?? 1;
    document.getElementById("stat-xp").textContent = (
        run.xpToNextLevel ?? 0
    ).toLocaleString();
    document.getElementById("stat-money").innerHTML =
        '<span class="btc">₿</span>' + (run.money ?? 0).toLocaleString();
    document.getElementById("stat-lifetime-money").innerHTML =
        '<span class="btc">₿</span>' +
        (run.lifetimeMoney ?? 0).toLocaleString();
    document.getElementById("stat-blocks").textContent = (
        run.totalBlocksMined ?? 0
    ).toLocaleString();
    document.getElementById("stat-max-energy").textContent =
        run.maxEnergy ?? 100;

    const statusEl = document.getElementById("stat-status");
    statusEl.textContent = run.isActive ? "ACTIVE" : "ENDED";
    statusEl.className = run.isActive ? "stat-value green" : "stat-value red";

    document.getElementById("stat-tool").textContent = "...";
    document.getElementById("stat-tool").textContent = await resolveToolName(
        run.equippedToolId,
    );

    const isQuotaDay = (day + 1) % DAYS_TILL_QUOTA === 0;
    document.getElementById("quota-banner").style.display =
        isQuotaDay && run.isActive ? "block" : "none";
    const daysTillQuota = DAYS_TILL_QUOTA - 1 - (day % DAYS_TILL_QUOTA);
    document.getElementById("stat-quota-days").textContent = daysTillQuota;
};

const loadMaps = async () => {
    const scroller = document.getElementById("maps-scroller");
    const meta = document.getElementById("maps-meta");
    try {
        const [mapsRes, allBlocks] = await Promise.all([
            fetch("/api/maps", { headers: authHeaders() }),
            loadBlockCatalogue(),
        ]);
        if (!mapsRes.ok) throw new Error();
        const maps = await mapsRes.json();

        if (!maps.length) {
            scroller.innerHTML =
                '<div class="maps-empty">NO MAPS AVAILABLE.</div>';
            meta.textContent = "0 MAPS";
            return;
        }

        meta.textContent = `${maps.length} MAP${maps.length !== 1 ? "S" : ""}`;
        renderMapCards(maps, allBlocks);
    } catch {
        scroller.innerHTML =
            '<div class="maps-empty">FAILED TO LOAD MAPS.<br/>CHECK CONNECTION.</div>';
        meta.textContent = "ERR";
    }
};

const PLANET_SPRITE_COUNT = 6;
const escapeHtml = (str) =>
    String(str ?? "").replace(
        /[&<>"']/g,
        (ch) =>
            ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
                ch
            ],
    );

const renderMapOres = (map, allBlocks) => {
    const ores = blocksForMapLevel(allBlocks, map.blockLevel);
    if (!ores.length) return "";

    const chips = ores
        .map(
            (block) => `
                <div class="ore-chip" title="${escapeHtml(block.mineralType)}">
                    <img class="ore-chip-icon" src="${oreIconUrl(block.mineralType, map.name)}"
                         alt="${escapeHtml(block.mineralType)}"
                         data-ore-name="${escapeHtml(block.mineralType)}"
                         onerror="handleOreIconError(this)">
                    <span class="ore-chip-label">${escapeHtml((block.mineralType || "?").toUpperCase())}</span>
                </div>`,
        )
        .join("");

    return `
        <div class="map-ores-row">
            <span class="map-detail-key">ORES</span>
            <div class="map-ores-chips">${chips}</div>
        </div>`;
};

const renderMapCards = (maps, allBlocks = []) => {
    const scroller = document.getElementById("maps-scroller");
    const runLevel = currentRun?.level ?? 1;

    scroller.innerHTML = maps
        .map((map, index) => {
            const locked = (map.minLevel ?? 1) > runLevel;
            const planetNumber = (index % PLANET_SPRITE_COUNT) + 1;
            const imgSrc = `images/planets/planet-${String(planetNumber).padStart(2, "0")}.png`;
            const initial = (map.name || "?").charAt(0).toUpperCase();

            return `
                <div class="map-card ${locked ? "is-locked" : ""}"
                     data-map-id="${map.id}"
                     onclick="${locked ? "" : `handleMapClick('${map.id}')`}">
                    <div class="map-card-image">
                        <img src="${imgSrc}" alt="${map.name}"
                             onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'img-fallback',textContent:'${initial}'}))">
                    </div>
                    <div class="map-card-body">
                        <div class="map-card-name">${(map.name || "UNKNOWN").toUpperCase()}</div>
                        <div class="map-card-details">
                            <div class="map-detail-row">
                                <span class="map-detail-key">MIN LVL</span>
                                <span class="map-detail-val blue">${map.minLevel ?? 1}</span>
                            </div>
                            <div class="map-detail-row">
                                <span class="map-detail-key">MINERAL RATE</span>
                                <span class="map-detail-val">${(map.mineralRate ?? 1).toFixed(2)}x</span>
                            </div>
                            <div class="map-detail-row">
                                <span class="map-detail-key">SCREENS</span>
                                <span class="map-detail-val">${map.verticalScreens ?? 1}</span>
                            </div>
                            <div class="map-detail-row">
                                <span class="map-detail-key">SCREEN SIZE</span>
                                <span class="map-detail-val">${map.screenWidth ?? 10}x${map.screenHeight ?? 6}</span>
                            </div>
                        </div>
                        ${renderMapOres(map, allBlocks)}
                        <div class="map-card-footer">
                            <button class="map-play-btn" ${locked ? "disabled" : ""}
                                    onclick="event.stopPropagation(); ${locked ? "" : `handleMapClick('${map.id}')`}">
                                ${locked ? "LOCKED" : "▶ DESCEND"}
                            </button>
                        </div>
                    </div>
                    ${locked ? `<div class="map-lock-overlay">🔒 REQUIRES LEVEL ${map.minLevel}</div>` : ""}
                </div>
            `;
        })
        .join("");
};

const handleMapClick = (mapId) => {
    if (!activeRunId) {
        alert("No active run selected. Please start a run from the menu.");
        return;
    }
    window.location.href = `map.html?mapId=${encodeURIComponent(mapId)}`;
};

const loadSessions = async () => {
    const logEl = document.getElementById("game-sessions-log");
    const meta = document.getElementById("sessions-meta");
    if (!activeRunId) {
        logEl.innerHTML = '<div class="detail-placeholder">NO ACTIVE RUN.</div>';
        meta.textContent = "0 SESSIONS";
        return;
    }
    try {
        const res = await fetch(`/api/runs/${activeRunId}/sessions`, {
            headers: authHeaders(),
        });
        if (!res.ok) throw new Error();
        const data = await res.json();
        const sessions = data.sessions ?? data ?? [];

        meta.textContent = `${sessions.length} SESSION${sessions.length !== 1 ? "S" : ""}`;
        logEl.innerHTML = renderSessions(sessions, {
            showViewAction: true,
            viewActionHandler: "viewSessionMap",
        });
    } catch {
        logEl.innerHTML = '<div class="detail-placeholder">FAILED TO LOAD SESSIONS.</div>';
        meta.textContent = "ERR";
    }
};

const viewSessionMap = (sessionId, mapId) => {
    window.location.href = `map.html?mapId=${encodeURIComponent(mapId)}&viewSessionId=${encodeURIComponent(sessionId)}`;
};

const init = async () => {
    if (!requireAuth()) return;

    const config = await getConfig();
    DAYS_TILL_QUOTA = config.daysTillQuota;

    const player = await loadPlayer(currentPlayerId);
    if (!player) return;

    await loadRun();
    await loadMaps();
    await loadSessions();
};

init();