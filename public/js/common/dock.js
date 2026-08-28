const goToGame = () => {
    window.location.href = "game.html";
};

const goToShop = () => {
    window.location.href = "shops.html";
};

const goToInventory = () => {
    window.location.href = "inventory.html";
};

const openQuitModal = () => {
    document.getElementById("quit-overlay").classList.add("open");
};

const closeQuitModal = () => {
    document.getElementById("quit-overlay").classList.remove("open");
};

const confirmQuit = () => {
    window.location.href = window.QUIT_TARGET || "menu.html";
};

const QUIT_MODAL_CONFIG = window.QUIT_MODAL_CONFIG || {
    title: "LEAVE RUN?",
    body: "You'll return to the menu. Your progress so far is already saved on the server.",
    confirmLabel: "LEAVE TO MENU",
};

const renderQuitModal = () => {
    if (document.getElementById("quit-overlay")) return; // page already has one
    const overlay = document.createElement("div");
    overlay.className = "quit-overlay";
    overlay.id = "quit-overlay";
    overlay.setAttribute("onclick", "if(event.target===this) closeQuitModal()");
    overlay.innerHTML = `
        <div class="quit-modal" id="quit-modal">
            <div class="quit-modal-title">${QUIT_MODAL_CONFIG.title}</div>
            <div class="quit-modal-body">${QUIT_MODAL_CONFIG.body}</div>
            <div class="quit-modal-actions">
                <button class="quit-modal-btn quit-modal-cancel" onclick="closeQuitModal()">STAY</button>
                <button class="quit-modal-btn quit-modal-confirm" onclick="confirmQuit()">${QUIT_MODAL_CONFIG.confirmLabel}</button>
            </div>
        </div>
    `;
    document.body.appendChild(overlay);
};

renderQuitModal();