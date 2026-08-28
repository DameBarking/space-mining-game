let currentPlayerId = localStorage.getItem("playerId") || "";
let currentUsername = "";
let allRuns = [];
let selectedRunId = null;

const loadRuns = async () => {
    const listEl = document.getElementById("history-list");
    const countLabel = document.getElementById("history-count-label");

    try {
        const res = await fetch(`/api/players/${currentPlayerId}/runs`, {
            headers: authHeaders(),
        });
        if (!res.ok) throw new Error();
        const data = await res.json();
        allRuns = data.runs ?? data ?? [];

        countLabel.textContent = `${allRuns.length} RUN${allRuns.length !== 1 ? "S" : ""}`;

        if (!allRuns.length) {
            listEl.innerHTML =
                '<div class="history-empty">NO RUNS YET.<br/>HEAD TO THE MENU TO START MINING!</div>';
            return;
        }

        renderHistoryTable(allRuns);
    } catch {
        countLabel.textContent = "ERROR";
        listEl.innerHTML =
            '<div class="history-empty">FAILED TO LOAD RUN HISTORY.<br/>CHECK CONNECTION.</div>';
    }
};

const renderHistoryTable = (runs) => {
    document.getElementById("history-list").innerHTML = renderRunTable(runs, selectedRunId, {
        showViewAction: true,
    });
};

const selectRun = async (runId) => {
    selectedRunId = runId;
    renderHistoryTable(allRuns);
    await loadRunDetail(runId, allRuns);
};

const init = async () => {
    if (!requireAuth()) return;

    const player = await loadPlayer(currentPlayerId);
    if (!player) return;
    currentUsername = player.username;

    await loadRuns();
};

init();
