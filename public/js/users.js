let currentPlayerId = localStorage.getItem("playerId") || "";
let searchDebounceTimer = null;
let selectedPlayerId = null;
let selectedPlayerRuns = [];
let selectedRunId = null;

const onSearchInput = () => {
    clearTimeout(searchDebounceTimer);
    searchDebounceTimer = setTimeout(runSearch, 300);
};

document.addEventListener("DOMContentLoaded", () => {
    const input = document.getElementById("search-input");
    input.addEventListener("input", onSearchInput);
    input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
            clearTimeout(searchDebounceTimer);
            runSearch();
        }
    });
});

const runSearch = async () => {
    const query = document.getElementById("search-input").value.trim();
    const resultsEl = document.getElementById("users-results");
    const countLabel = document.getElementById("results-count-label");

    try {
        const url = query
            ? `/api/players?username=${encodeURIComponent(query)}`
            : "/api/players";
        const res = await fetch(url, { headers: authHeaders() });
        if (!res.ok) throw new Error();
        const data = await res.json();
        const players = data.players ?? data ?? [];

        countLabel.textContent = `${players.length} MINER${players.length !== 1 ? "S" : ""}`;

        if (!players.length) {
            resultsEl.innerHTML =
                '<div class="users-empty">NO MINERS FOUND.</div>';
            return;
        }

        renderUserResults(players);
    } catch {
        countLabel.textContent = "ERROR";
        resultsEl.innerHTML =
            '<div class="users-empty">FAILED TO LOAD MINERS.<br/>CHECK CONNECTION.</div>';
    }
};

const renderUserResults = (players) => {
    const resultsEl = document.getElementById("users-results");

    let html = `
        <table class="users-table">
            <thead>
                <tr>
                    <th>USERNAME</th>
                    <th>MEMBER SINCE</th>
                </tr>
            </thead>
            <tbody>
    `;

    players.forEach((player) => {
        const isSelected = player.id === selectedPlayerId;
        const joined = formatDate(player.createdAt);

        html += `
            <tr class="${isSelected ? "is-selected" : ""}" onclick="selectPlayer('${player.id}')">
                <td class="users-username">${(player.username ?? "UNKNOWN").toUpperCase()}</td>
                <td>${joined}</td>
            </tr>
        `;
    });

    html += "</tbody></table>";
    resultsEl.innerHTML = html;
};

const selectPlayer = async (playerId) => {
    selectedPlayerId = playerId;
    selectedRunId = null;

    document.getElementById("profile-panel").style.display = "block";
    document.getElementById("runs-panel").style.display = "block";
    document.getElementById("detail-panel").style.display = "block";
    document.getElementById("detail-content").innerHTML =
        '<div class="detail-placeholder">SELECT A RUN ABOVE TO VIEW FULL DETAILS.</div>';
    document.getElementById("detail-meta").textContent = "";

    await loadPlayerProfile(playerId);
};

const loadPlayerProfile = async (playerId) => {
    const summaryEl = document.getElementById("profile-summary");
    const selectedMeta = document.getElementById("selected-meta");
    const runsList = document.getElementById("player-runs-list");
    const runsCountLabel = document.getElementById("runs-count-label");

    summaryEl.textContent = "LOADING...";
    runsList.innerHTML = '<div class="history-empty">LOADING RUNS...</div>';

    try {
        const [playerRes, runsRes] = await Promise.all([
            fetch(`/api/players/${playerId}`, { headers: authHeaders() }),
            fetch(`/api/players/${playerId}/runs`, {
                headers: authHeaders(),
            }),
        ]);

        if (!playerRes.ok) throw new Error("PLAYER_FETCH_FAILED");

        const player = await playerRes.json();
        const runsData = runsRes.ok ? await runsRes.json() : [];
        const runs = runsData.runs ?? runsData ?? [];
        selectedPlayerRuns = runs;

        const joined = formatDate(player.createdAt, "UNKNOWN");
        summaryEl.textContent = player.username.toUpperCase();
        selectedMeta.textContent = `MEMBER SINCE ${joined}`;

        const bestDays = runs.reduce(
            (m, r) => Math.max(m, r.daysSurvived ?? 0),
            0,
        );
        const totalBlocks = runs.reduce(
            (s, r) => s + (r.totalBlocksMined ?? 0),
            0,
        );
        const totalMoney = runs.reduce(
            (s, r) => s + (r.lifetimeMoney ?? 0),
            0,
        );

        document.getElementById("stat-best-run").textContent =
            bestDays + " days";
        document.getElementById("stat-total-runs").textContent = runs.length;
        document.getElementById("stat-blocks").textContent =
            totalBlocks.toLocaleString();
        document.getElementById("stat-money").innerHTML =
            '<span class="btc">₿</span>' + totalMoney.toLocaleString();

        runsCountLabel.textContent = `${runs.length} RUN${runs.length !== 1 ? "S" : ""}`;

        if (!runs.length) {
            runsList.innerHTML =
                '<div class="history-empty">THIS MINER HAS NOT STARTED A RUN YET.</div>';
            return;
        }

        renderPlayerRuns(runs);
    } catch {
        summaryEl.textContent = "FAILED TO LOAD PROFILE.";
        runsList.innerHTML =
            '<div class="history-empty">FAILED TO LOAD RUNS.<br/>CHECK CONNECTION.</div>';
    }
};

const renderPlayerRuns = (runs) => {
    document.getElementById("player-runs-list").innerHTML = renderRunTable(runs, selectedRunId);
};

const selectRun = async (runId) => {
    selectedRunId = runId;
    renderPlayerRuns(selectedPlayerRuns);

    await loadRunDetail(runId, selectedPlayerRuns);
};

const init = async () => {
    if (!requireAuth()) return;

    const player = await loadPlayer(currentPlayerId);
    if (!player) return;

    await runSearch();
};

init();
