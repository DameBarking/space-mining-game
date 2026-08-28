const authHeaders = () => ({
    "Content-Type": "application/json",
    Authorization: `Bearer ${localStorage.getItem("token") || ""}`,
});

const requireAuth = () => {
    const token = localStorage.getItem("token");
    if (!token) {
        window.location.href = "login.html";
        return false;
    }
    return true;
};

const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("playerId");
    localStorage.removeItem("activeRunId");
    window.location.href = "login.html";
};

const loadPlayer = async (currentPlayerId) => {
    if (!currentPlayerId) return null;
    try {
        const res = await fetch(`/api/players/${currentPlayerId}`, {
            headers: authHeaders(),
        });
        if (!res.ok) {
            handleLogout();
            return null;
        }
        const player = await res.json();
        const badge = document.getElementById("player-badge");
        if (badge) {
            badge.textContent = `MINER: ${player.username.toUpperCase()}`;
        }
        return player;
    } catch {
        return null;
    }
};

let _configCache = null;
const getConfig = async () => {
    if (_configCache) return _configCache;
    try {
        const res = await fetch("/api/config");
        _configCache = await res.json();
    } catch {
        _configCache = { daysTillQuota: 4 };
    }
    return _configCache;
};

const slugify = (name) =>
    (name || "")
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
