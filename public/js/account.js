let currentPlayerId = localStorage.getItem("playerId") || "";
let currentPlayer = null;

const showMsg = (elId, text, type) => {
    const el = document.getElementById(elId);
    el.textContent = text;
    el.className = `msg visible ${type}`;
};

const clearMsg = (elId) => {
    const el = document.getElementById(elId);
    el.textContent = "";
    el.className = "msg";
};

const loadAccountPlayer = async () => {
    const player = await loadPlayer(currentPlayerId);
    if (!player) return false;
    currentPlayer = player;

    document.getElementById("account-username").value = player.username;
    document.getElementById("account-email").value = player.email;

    const joined = player.createdAt
        ? new Date(player.createdAt).toLocaleDateString()
        : "UNKNOWN";
    document.getElementById("member-since-label").textContent =
        `MEMBER SINCE ${joined}`;

    return true;
};

const handleSaveProfile = async () => {
    const btn = document.getElementById("save-btn");
    const username = document.getElementById("account-username").value.trim();
    const email = document.getElementById("account-email").value.trim();

    clearMsg("profile-msg");

    if (!username || !email) {
        showMsg("profile-msg", "USERNAME AND EMAIL ARE REQUIRED.", "error");
        return;
    }

    btn.disabled = true;
    btn.textContent = "SAVING...";

    try {
        const res = await fetch(`/api/players/${currentPlayerId}`, {
            method: "PUT",
            headers: authHeaders(),
            body: JSON.stringify({ username, email }),
        });

        if (!res.ok) {
            const data = await res.json().catch(() => ({}));
            showMsg(
                "profile-msg",
                data.error?.message?.toUpperCase() || "FAILED TO SAVE CHANGES.",
                "error",
            );
            return;
        }

        const updated = await res.json();
        currentPlayer = updated;
        document.getElementById("player-badge").textContent =
            `MINER: ${updated.username.toUpperCase()}`;
        showMsg("profile-msg", "PROFILE UPDATED.", "success");
    } catch {
        showMsg("profile-msg", "CONNECTION FAILED. CHECK SERVER.", "error");
    } finally {
        btn.disabled = false;
        btn.textContent = "SAVE CHANGES";
    }
};

const handleChangePassword = async () => {
    const btn = document.getElementById("password-btn");
    const currentPassword = document.getElementById("current-password").value;
    const newPassword = document.getElementById("new-password").value;
    const confirmPassword = document.getElementById("confirm-password").value;

    clearMsg("password-msg");

    if (!currentPassword || !newPassword || !confirmPassword) {
        showMsg("password-msg", "ALL FIELDS ARE REQUIRED.", "error");
        return;
    }
    if (newPassword.length < 6) {
        showMsg(
            "password-msg",
            "NEW PASSWORD MUST BE AT LEAST 6 CHARACTERS.",
            "error",
        );
        return;
    }
    if (newPassword !== confirmPassword) {
        showMsg("password-msg", "NEW PASSWORDS DO NOT MATCH.", "error");
        return;
    }

    btn.disabled = true;
    btn.textContent = "UPDATING...";

    try {
        const res = await fetch(`/api/players/${currentPlayerId}/password`, {
            method: "PUT",
            headers: authHeaders(),
            body: JSON.stringify({ currentPassword, newPassword }),
        });

        if (!res.ok) {
            const data = await res.json().catch(() => ({}));
            showMsg(
                "password-msg",
                data.error?.message?.toUpperCase() ||
                    "FAILED TO UPDATE PASSWORD.",
                "error",
            );
            return;
        }

        document.getElementById("current-password").value = "";
        document.getElementById("new-password").value = "";
        document.getElementById("confirm-password").value = "";
        showMsg("password-msg", "PASSWORD UPDATED.", "success");
    } catch {
        showMsg("password-msg", "CONNECTION FAILED. CHECK SERVER.", "error");
    } finally {
        btn.disabled = false;
        btn.textContent = "UPDATE PASSWORD";
    }
};

const handleDeleteAccount = async () => {
    const btn = document.getElementById("delete-btn");
    const confirmInput = document.getElementById("confirm-username");
    const typed = confirmInput.value.trim();

    clearMsg("delete-msg");

    if (!currentPlayer) return;

    if (typed !== currentPlayer.username) {
        showMsg(
            "delete-msg",
            "TYPED USERNAME DOES NOT MATCH. ACCOUNT NOT DELETED.",
            "error",
        );
        return;
    }

    if (
        !confirm(
            "This will permanently delete your account and all run data. Continue?",
        )
    ) {
        return;
    }

    btn.disabled = true;
    btn.textContent = "DELETING...";

    try {
        const res = await fetch(`/api/players/${currentPlayerId}`, {
            method: "DELETE",
            headers: authHeaders(),
        });

        if (!res.ok && res.status !== 204) {
            const data = await res.json().catch(() => ({}));
            showMsg(
                "delete-msg",
                data.error?.message?.toUpperCase() || "FAILED TO DELETE ACCOUNT.",
                "error",
            );
            return;
        }
        localStorage.removeItem("token");
        localStorage.removeItem("playerId");
        window.location.href = "login.html";
    } catch {
        showMsg("delete-msg", "CONNECTION FAILED. CHECK SERVER.", "error");
    } finally {
        btn.disabled = false;
        btn.textContent = "DELETE ACCOUNT";
    }
};

// ── Init ──
const init = async () => {
    if (!requireAuth()) return;

    const playerOk = await loadAccountPlayer();
    if (!playerOk) return;
};

init();