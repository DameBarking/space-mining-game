const sortRunsByActiveThenDate = (runs) => {
    return [...runs].sort((a, b) => {
        if (a.isActive && !b.isActive) return -1;
        if (!a.isActive && b.isActive) return 1;
        return new Date(b.createdAt ?? 0) - new Date(a.createdAt ?? 0);
    });
};

const renderRunTable = (runs, selectedRunId, { showViewAction = false } = {}) => {
    const sorted = sortRunsByActiveThenDate(runs);

    let html = `
        <table class="history-table">
            <thead>
                <tr>
                    <th>RUN</th>
                    <th>STATUS</th>
                    <th>DAY</th>
                    <th>LEVEL</th>
                    <th>BLOCKS</th>
                    <th>MONEY</th>
                    <th>STARTED</th>
                    ${showViewAction ? "<th></th>" : ""}
                </tr>
            </thead>
            <tbody>
    `;

    sorted.forEach((run, i) => {
        const runNumber = sorted.length - i;
        const isSelected = run.id === selectedRunId;
        const started = formatDate(run.createdAt);

        html += `
            <tr class="${isSelected ? "is-selected" : ""}" onclick="selectRun('${run.id}')">
                <td class="history-run-id">RUN #${runNumber}</td>
                <td><span class="badge ${run.isActive ? "active" : "ended"}">${run.isActive ? "ACTIVE" : "ENDED"}</span></td>
                <td>${run.daysSurvived ?? 0}</td>
                <td>${run.level ?? 1}</td>
                <td>${(run.totalBlocksMined ?? 0).toLocaleString()}</td>
                <td class="history-money"><span class="btc">₿</span>${(run.money ?? 0).toLocaleString()}</td>
                <td>${started}</td>
                ${
                    showViewAction
                        ? `<td>
                            <button class="history-view-btn ${isSelected ? "is-selected" : ""}" onclick="event.stopPropagation(); selectRun('${run.id}')">
                                ${isSelected ? "VIEWING" : "VIEW"}
                            </button>
                           </td>`
                        : ""
                }
            </tr>
        `;
    });

    html += "</tbody></table>";
    return html;
};

const renderInventory = (invItems, equippedToolId) => {
    if (!invItems.length) {
        return '<div class="detail-placeholder">NO ITEMS IN INVENTORY.</div>';
    }

    let html = '<div class="inventory-grid">';

    invItems.forEach((entry) => {
        const item = entry.item ?? {};
        const isEquipped = item.id && item.id === equippedToolId;

        html += `
            <div class="inventory-card">
                <div class="inventory-card-head">
                    <span class="inventory-item-name">${(item.name ?? "UNKNOWN").toUpperCase()}</span>
                    <span class="inventory-item-type">${(item.type ?? "?").toUpperCase()}</span>
                </div>
                <div class="inventory-item-desc">${item.description ?? ""}</div>
                <div class="inventory-item-stats">
                    <span>QTY <b>${entry.quantity ?? 1}</b></span>
                    ${item.effectType ? `<span>EFFECT <b>${item.effectType.toUpperCase()}</b></span>` : ""}
                    ${isEquipped ? "<span><b>EQUIPPED</b></span>" : ""}
                </div>
            </div>
        `;
    });

    html += "</div>";
    return html;
};

const renderSessions = (sessions, { showViewAction = false, viewActionHandler = "viewSessionMap" } = {}) => {
    if (!sessions.length) {
        return '<div class="detail-placeholder">NO SESSIONS PLAYED YET.</div>';
    }

    const sorted = [...sessions].sort(
        (a, b) => new Date(a.startTime ?? 0) - new Date(b.startTime ?? 0),
    );

    let html = `
        <table class="sessions-table">
            <thead>
                <tr>
                    <th>DAY</th>
                    <th>RESULT</th>
                    <th>BLOCKS</th>
                    <th>MONEY</th>
                    <th>ENERGY LEFT</th>
                    <th>TIME SPENT</th>
                    <th>QUOTA</th>
                    ${showViewAction ? "<th></th>" : ""}
                </tr>
            </thead>
            <tbody>
    `;

    sorted.forEach((session) => {
        const inProgress = !session.endTime;
        const badgeClass = inProgress
            ? "progress"
            : session.win
              ? "win"
              : "loss";
        const badgeLabel = inProgress
            ? "IN PROGRESS"
            : session.win
              ? "WIN"
              : "LOSS";

        html += `
            <tr>
                <td class="sessions-day">DAY ${session.dayNumber ?? "?"}</td>
                <td><span class="badge ${badgeClass}">${badgeLabel}</span></td>
                <td>${(session.blocksMined ?? 0).toLocaleString()}</td>
                <td><span class="btc">₿</span>${(session.moneyCollected ?? 0).toLocaleString()}</td>
                <td>${session.energyLeft ?? 0}</td>
                <td>${session.timeSpent ?? 0}s</td>
                <td><span class="btc">₿</span>${(session.quota ?? 0).toLocaleString()}</td>
                ${
                    showViewAction
                        ? `<td>
                            <button class="history-view-btn" onclick="event.stopPropagation(); ${viewActionHandler}('${session.id}', '${session.mapId}')">
                                VIEW MAP
                            </button>
                           </td>`
                        : ""
                }
            </tr>
        `;
    });

    html += "</tbody></table>";
    return html;
};

const loadRunDetail = async (runId, runsForNumbering) => {
    const detailContent = document.getElementById("detail-content");
    const detailMeta = document.getElementById("detail-meta");

    detailContent.innerHTML =
        '<div class="detail-placeholder">LOADING RUN DETAILS...</div>';
    detailMeta.textContent = "";

    try {
        const [runRes, sessionsRes, inventoryRes] = await Promise.all([
            fetch(`/api/runs/${runId}`, { headers: authHeaders() }),
            fetch(`/api/runs/${runId}/sessions`, { headers: authHeaders() }),
            fetch(`/api/runs/${runId}/inventory`, { headers: authHeaders() }),
        ]);

        if (!runRes.ok) throw new Error("RUN_FETCH_FAILED");

        const run = await runRes.json();
        const sessionsData = sessionsRes.ok ? await sessionsRes.json() : [];
        const sessions = sessionsData.sessions ?? sessionsData ?? [];
        const inventoryData = inventoryRes.ok
            ? await inventoryRes.json()
            : null;
        const inventoryItems = inventoryData?.items ?? [];

        const sorted = sortRunsByActiveThenDate(runsForNumbering);
        const runIndex = sorted.findIndex((r) => r.id === run.id);
        const runNumber = runIndex === -1 ? "?" : sorted.length - runIndex;

        detailMeta.textContent = `RUN #${runNumber}`;

        detailContent.innerHTML = `
            <div class="detail-header">
                <span class="detail-run-title">RUN #${runNumber}</span>
                <span class="badge ${run.isActive ? "active" : "ended"}">${run.isActive ? "ACTIVE" : "ENDED"}</span>
            </div>

            <div class="detail-grid">
                <div class="stat-box">
                    <div class="stat-label">DAYS SURVIVED</div>
                    <div class="stat-value">${run.daysSurvived ?? 0}</div>
                </div>
                <div class="stat-box">
                    <div class="stat-label">LEVEL</div>
                    <div class="stat-value blue">${run.level ?? 1}</div>
                </div>
                <div class="stat-box">
                    <div class="stat-label">BLOCKS MINED</div>
                    <div class="stat-value green">${(run.totalBlocksMined ?? 0).toLocaleString()}</div>
                </div>
                <div class="stat-box">
                    <div class="stat-label">LIFETIME <span class="btc">₿</span></div>
                    <div class="stat-value purple">${(run.lifetimeMoney ?? 0).toLocaleString()}</div>
                </div>
            </div>

            <div class="detail-section">
                <div class="detail-section-head">
                    <span class="detail-section-title">▸ INVENTORY</span>
                    <span class="detail-section-meta">${inventoryItems.length} ITEM${inventoryItems.length !== 1 ? "S" : ""}</span>
                </div>
                ${renderInventory(inventoryItems, run.equippedToolId)}
            </div>

            <div class="detail-section">
                <div class="detail-section-head">
                    <span class="detail-section-title">▸ SESSION LOG</span>
                    <span class="detail-section-meta">${sessions.length} SESSION${sessions.length !== 1 ? "S" : ""}</span>
                </div>
                ${renderSessions(sessions)}
            </div>
        `;
    } catch {
        detailContent.innerHTML =
            '<div class="detail-error">FAILED TO LOAD RUN DETAILS.<br/>CHECK CONNECTION.</div>';
    }
};