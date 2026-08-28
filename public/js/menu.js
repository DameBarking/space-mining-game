let currentPlayerId = localStorage.getItem("playerId") || "";
let currentUsername = "";
let lbFilter = "days";
let allRuns = [];

let DAYS_TILL_QUOTA = 4;

const loadStats = async () => {
    if (!currentPlayerId) return;
    try {
        const res = await fetch(`/api/players/${currentPlayerId}/runs`, {
            headers: authHeaders(),
        });
        if (!res.ok) return;
        const data = await res.json();
        allRuns = data.runs ?? data ?? [];

        const totalRuns = allRuns.length;
        const bestDays = allRuns.reduce(
            (m, r) => Math.max(m, r.daysSurvived ?? 0),
            0,
        );
        const totalBlocks = allRuns.reduce(
            (s, r) => s + (r.totalBlocksMined ?? 0),
            0,
        );
        const totalMoney = allRuns.reduce(
            (s, r) => s + (r.lifetimeMoney ?? 0),
            0,
        );

        document.getElementById("stat-best-run").textContent =
            bestDays + " days";
        document.getElementById("stat-total-runs").textContent = totalRuns;
        document.getElementById("stat-blocks").textContent =
            totalBlocks.toLocaleString();
        document.getElementById("stat-money").innerHTML =
            '<span class="btc">₿</span>' + totalMoney.toLocaleString();
        document.getElementById("stats-updated").textContent = "LIVE";

        renderRunCards(allRuns);
    } catch {
        document.getElementById("stats-updated").textContent = "ERR";
    }
};

const renderRunCards = (runs) => {
    const scroller = document.getElementById("runs-scroller");
    const countLabel = document.getElementById("run-count-label");

    const activeCount = runs.filter((r) => r.isActive).length;
    countLabel.textContent = `${runs.length} RUN${runs.length !== 1 ? "S" : ""} · ${activeCount} ACTIVE`;

    const sorted = sortRunsByActiveThenDate(runs);

    let html = "";

    html += `
        <div class="run-card new-run" onclick="createNewRun()">
            <div class="new-run-plus">+</div>
            <div class="new-run-label">NEW RUN</div>
        </div>
    `;

    sorted.forEach((run, i) => {
        const isActive = run.isActive;
        const day = run.daysSurvived ?? 0;
        const isQuotaDay = (day + 1) % DAYS_TILL_QUOTA === 0;
        const cardClass = isActive ? "is-active" : "is-ended";
        const statusLabel = isActive ? "ACTIVE" : "ENDED";
        const statusClass = isActive ? "active" : "ended";
        const runNumber = sorted.length - i;

        html += `
            <div class="run-card ${cardClass}" onclick="${isActive ? `startRun('${run.id}')` : ""}">
                ${isActive && isQuotaDay ? '<div class="card-quota-warn">⚠ QUOTA DAY</div>' : ""}
                <div class="card-header">
                    <span class="card-header-left">
                        <span class="card-run-id">RUN #${runNumber}</span>
                        <button class="card-delete-btn" title="Delete this run"
                                onclick="event.stopPropagation(); deleteRun('${run.id}', ${runNumber})">🗑</button>
                    </span>
                    <span class="card-status-badge ${statusClass}">${statusLabel}</span>
                </div>
                <div class="card-stats">
                    <div class="card-stat-row">
                        <span class="card-stat-key">DAY</span>
                        <span class="card-stat-val gold">${day}</span>
                    </div>
                    <div class="card-stat-row">
                        <span class="card-stat-key">MONEY</span>
                        <span class="card-stat-val gold"><span class="btc">₿</span>${(run.money ?? 0).toLocaleString()}</span>
                    </div>
                    <div class="card-stat-row">
                        <span class="card-stat-key">BLOCKS</span>
                        <span class="card-stat-val green">${(run.totalBlocksMined ?? 0).toLocaleString()}</span>
                    </div>
                    <div class="card-stat-row">
                        <span class="card-stat-key">LEVEL</span>
                        <span class="card-stat-val blue">${run.level ?? 1}</span>
                    </div>
                </div>
                ${
                    isActive
                        ? `
                <div class="card-footer">
                    <button class="card-play-btn" onclick="event.stopPropagation(); startRun('${run.id}')">▶ START</button>
                </div>`
                        : ""
                }
            </div>
        `;
    });

    scroller.innerHTML = html;
};

const startRun = (runId) => {
    localStorage.setItem("activeRunId", runId);
    window.location.href = "game.html";
};

const deleteRun = async (runId, runNumber) => {
    if (
        !confirm(
            `Permanently delete Run #${runNumber}? This can't be undone — its leaderboard entry goes with it.`,
        )
    ) {
        return;
    }

    if (localStorage.getItem("activeRunId") === runId) {
        localStorage.removeItem("activeRunId");
    }

    try {
        const res = await fetch(`/api/runs/${runId}`, {
            method: "DELETE",
            headers: authHeaders(),
        });
        if (!res.ok && res.status !== 204) {
            alert("Failed to delete run.");
            return;
        }
        await loadStats();
    } catch {
        alert("Connection failed. Check server.");
    }
};

const createNewRun = async () => {
    try {
        const res = await fetch(`/api/players/${currentPlayerId}/runs`, {
            method: "POST",
            headers: authHeaders(),
        });
        if (!res.ok) {
            alert("Failed to start new run.");
            return;
        }
        await loadStats();
    } catch {
        alert("Connection error.");
    }
};

const RANK_CLASSES = ["r1", "r2", "r3", "r4", "r5"];

const setLbFilter = (filter) => {
    lbFilter = filter;
    document
        .getElementById("filter-days")
        .classList.toggle("active", filter === "days");
    document
        .getElementById("filter-blocks")
        .classList.toggle("active", filter === "blocks");
    document
        .getElementById("filter-money")
        .classList.toggle("active", filter === "money");
    loadLeaderboard();
};

const loadLeaderboard = async () => {
    const container = document.getElementById("lb-content");
    container.innerHTML = '<div class="lb-loading">FETCHING SCORES...</div>';

    try {
        const res = await fetch(`/api/leaderboard?sort=${lbFilter}&limit=10`, {
            headers: authHeaders(),
        });
        if (!res.ok) throw new Error();
        const data = await res.json();
        const entries = Array.isArray(data)
            ? data
            : (data.leaderboard ?? data.entries ?? []);

        if (!entries.length) {
            container.innerHTML =
                '<div class="lb-empty">NO SCORES YET.<br/>BE THE FIRST TO MINE!</div>';
            return;
        }

        const colMap = {
            days: "daysSurvived",
            blocks: "totalBlocksMined",
            money: "lifetimeMoney",
        };
        const col = colMap[lbFilter];
        const colLabel = {
            days: "DAYS",
            blocks: "BLOCKS",
            money: '<span class="btc">₿</span> EARNED',
        }[lbFilter];

        let html = `
            <table class="lb-table">
                <thead><tr>
                    <th>#</th>
                    <th>MINER</th>
                    <th>${colLabel}</th>
                </tr></thead>
                <tbody>
        `;

        entries.forEach((entry, i) => {
            const rankClass = RANK_CLASSES[i] || "other";
            const rankSymbol =
                [
                    `<img src="images/rank-1.png" class="rank-icon" alt="1st" onerror="this.replaceWith(document.createTextNode('#1'))">`,
                    `<img src="images/rank-2.png" class="rank-icon" alt="2nd" onerror="this.replaceWith(document.createTextNode('#2'))">`,
                    `<img src="images/rank-3.png" class="rank-icon" alt="3rd" onerror="this.replaceWith(document.createTextNode('#3'))">`,
                    `<img src="images/rank-4.png" class="rank-icon" alt="4th" onerror="this.replaceWith(document.createTextNode('#4'))">`,
                    `<img src="images/rank-5.png" class="rank-icon" alt="5th" onerror="this.replaceWith(document.createTextNode('#5'))">`,
                ][i] || `#${i + 1}`;
            const isYou =
                entry.playerId === currentPlayerId ||
                entry.username === currentUsername;
            const nameClass = isYou ? "lb-name is-you" : "lb-name";
            const val = entry[col] ?? entry.score ?? "–";
            const displayVal =
                lbFilter === "money"
                    ? '<span class="btc">₿</span>' +
                      Number(val).toLocaleString()
                    : Number(val).toLocaleString();

            html += `
                <tr>
                    <td class="lb-rank ${rankClass}">${rankSymbol}</td>
                    <td class="${nameClass}">${(entry.username || "UNKNOWN").toUpperCase()}</td>
                    <td class="lb-score">${displayVal}</td>
                </tr>
            `;
        });

        html += "</tbody></table>";
        container.innerHTML = html;
    } catch {
        container.innerHTML =
            '<div class="lb-empty">FAILED TO LOAD SCORES.<br/>CHECK CONNECTION.</div>';
    }
};

const init = async () => {
    if (!requireAuth()) return;

    const config = await getConfig();
    DAYS_TILL_QUOTA = config.daysTillQuota;

    const player = await loadPlayer(currentPlayerId);
    if (!player) return;
    currentUsername = player.username;

    await loadStats();
    await loadLeaderboard();
};

init();
