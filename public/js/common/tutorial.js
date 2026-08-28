const TUTORIAL_STORAGE_KEY = "tutorial_state";
const TUTORIAL_HOLE_PADDING = 10;

const CURRENT_PAGE = (() => {
    const last = window.location.pathname.split("/").pop();
    return last && last.length > 0 ? last : "menu.html";
})();

const q = (selector) => document.querySelector(selector);

const shopFindItemCard = (itemName) => q(`#shelf-grid .item-card[data-item-name="${itemName}"]`);

const shopAlreadyOwnsItemNamed = (itemName) => {
    try {
        if (typeof shopEntries === "undefined" || typeof ownedItemIds === "undefined") return false;
        const entry = shopEntries.find((e) => e.item?.name === itemName);
        return Boolean(entry && ownedItemIds.has(String(entry.item.id)));
    } catch {
        return false;
    }
};

const shopSwitchCategory = (category) => {
    try {
        selectCategory(category);
    } catch {
    }
};

const mapOpenInventoryModal = () => {
    try {
        openInventoryModal();
    } catch {
    }
};

const mapCloseInventoryModal = () => {
    try {
        closeInventoryModal();
    } catch {
    }
};

const mapInventoryModalIsOpen = () => {
    try {
        return typeof inventoryModalOpen !== "undefined" && inventoryModalOpen;
    } catch {
        return false;
    }
};

const mapScrollToBottom = async () => {
    const scroller = q("#mine-scroller");
    if (!scroller) return;
    for (let i = 0; i < 40; i++) {
        scroller.scrollTop = scroller.scrollHeight;
        await new Promise((resolve) => setTimeout(resolve, 30));
        try {
            if (typeof builtRows !== "undefined" && typeof gridRows !== "undefined" && builtRows >= gridRows) break;
        } catch {
            break;
        }
    }
    scroller.scrollTop = scroller.scrollHeight;
};

const mapScrollToTop = () => {
    const scroller = q("#mine-scroller");
    if (scroller) scroller.scrollTo({ top: 0, behavior: "smooth" });
};

const STEPS = [
    {
        id: "start-run",
        page: "menu.html",
        type: "action",
        target: () => q("#runs-scroller"),
        title: "START YOUR FIRST RUN",
        body: "Every dive begins with a run. Tap NEW RUN to create one, then hit START to head down to the outpost.",
    },
    {
        id: "go-to-shop",
        page: "game.html",
        type: "action",
        target: () => q("#shop-btn"),
        title: "VISIT THE SHOP",
        body: "Before you dive, gear up. Tap the shop button to see what's for sale.",
    },
    {
        id: "shop-cat-tool",
        page: "shops.html",
        type: "info",
        target: () => q('.category-btn[data-category="tool"]'),
        onEnter: () => shopSwitchCategory("tool"),
        title: "TOOLS",
        body: "Tools, like pickaxes, decide which minerals you're strong enough to mine.",
    },
    {
        id: "shop-cat-consumable",
        page: "shops.html",
        type: "info",
        target: () => q('.category-btn[data-category="consumable"]'),
        onEnter: () => shopSwitchCategory("consumable"),
        title: "CONSUMABLES",
        body: "Consumables give a one-time boost during a dive, such as extra energy, more time, and more.",
    },
    {
        id: "shop-cat-upgrade",
        page: "shops.html",
        type: "info",
        target: () => q('.category-btn[data-category="upgrade"]'),
        onEnter: () => shopSwitchCategory("upgrade"),
        title: "UPGRADES",
        body: "Upgrades are permanent, passive bonuses that last the rest of this run.",
    },
    {
        id: "shop-money",
        page: "shops.html",
        type: "info",
        target: () => q("#run-money-badge"),
        title: "YOUR BALANCE",
        body: "This is how much money your run has to spend right now. You'll earn more by mining underground.",
    },
    {
        id: "shop-discount",
        page: "shops.html",
        type: "info",
        target: () => q('#shelf-grid .item-card[data-discounted="true"]') || q("#shelf-grid"),
        onEnter: () => shopSwitchCategory("tool"),
        title: "DAILY DISCOUNTS",
        body: () =>
            q('#shelf-grid .item-card[data-discounted="true"]')
                ? "Some items are discounted today, the crossed-out price is what they'll cost tomorrow."
                : "Nothing's discounted right now, but the shop's deals shuffle over time, so check back later.",
    },
    {
        id: "buy-pickaxe",
        page: "shops.html",
        type: "action",
        target: () => shopFindItemCard("Wood Pickaxe"),
        onEnter: () => shopSwitchCategory("tool"),
        autoSkipIf: () => shopAlreadyOwnsItemNamed("Wood Pickaxe"),
        auxOnTop: true,
        title: "BUY A WOOD PICKAXE",
        body: "Hover the Wood Pickaxe and hit BUY. You'll need a tool equipped before you can mine anything.",
    },
    {
        id: "go-to-inventory",
        page: "shops.html",
        type: "action",
        target: () => q("#inventory-btn"),
        title: "CHECK YOUR INVENTORY",
        body: "Tap the inventory button to see everything you've bought.",
    },
    {
        id: "inventory-explain",
        page: "inventory.html",
        type: "info",
        target: () => q("#inventory-grid"),
        title: "YOUR INVENTORY",
        body: "Hover any item to see its stats. Tools can be equipped from here too, your new Wood Pickaxe should be sitting in this grid now.",
    },
    {
        id: "go-to-game",
        page: "inventory.html",
        type: "action",
        target: () => q("#game-btn"),
        title: "BACK TO THE SURFACE",
        body: "Tap the game button to head back and pick a map to dive into.",
    },
    {
        id: "maps-explain",
        page: "game.html",
        type: "info",
        target: () => q(".maps-scroller"),
        title: "PICK A MAP",
        body: "Higher-level maps need a higher run level to unlock, but pay out better rewards and rarer minerals.",
    },
    {
        id: "start-dive",
        page: "game.html",
        type: "action",
        target: () => q(".map-card:not(.is-locked)"),
        title: "START YOUR FIRST DIVE",
        body: "Tap an unlocked map to descend. This kicks off your first mining session.",
    },
    {
        id: "hud-money",
        page: "map.html",
        type: "info",
        target: () => q("#hud-money"),
        title: "MONEY",
        body: "Every mineral you mine adds to your run's money.",
    },
    {
        id: "hud-timer",
        page: "map.html",
        type: "info",
        target: () => q("#hud-timer"),
        title: "DIVE TIMER",
        body: "This counts down for the whole dive. When it hits zero, the dive ends.",
    },
    {
        id: "hud-energy",
        page: "map.html",
        type: "info",
        target: () => q("#hud-energy-bar"),
        title: "ENERGY",
        body: "Mining costs energy. Run out, and the dive ends early.",
    },
    {
        id: "end-conditions",
        page: "map.html",
        type: "info",
        target: () => q("#mine-scroller"),
        title: "HOW A DIVE ENDS",
        body: "A dive ends when your energy or timer hits zero, or when you clear every block in the very last layer.",
    },
    {
        id: "reveal-last-layer",
        page: "map.html",
        type: "info",
        target: () => q(".block.is-last-layer") || q("#mine-scroller"),
        onEnter: () => mapScrollToBottom(),
        onExit: () => mapScrollToTop(),
        title: "THE LAST LAYER",
        body: "This gold-tinted row is the very bottom of the map. Clear it and the dive ends automatically, with a bonus.",
    },
    {
        id: "items-keybind",
        page: "map.html",
        type: "info",
        target: () => q("#inventory-btn"),
        title: "ITEMS ON THE GO",
        body: "Tap the items button, or press M, any time mid-dive to use a consumable or swap your tool without losing progress.",
    },
    {
        id: "consumables-modal",
        page: "map.html",
        type: "info",
        target: () => q("#map-inventory-grid"),
        onEnter: () => mapOpenInventoryModal(),
        onExit: () => mapCloseInventoryModal(),
        title: "USING CONSUMABLES",
        body: "Tapping a consumable here uses it right away. Tapping a tool equips it. Upgrades are always active, so there's nothing to tap for those.",
    },
    {
        id: "sample-block",
        page: "map.html",
        type: "info",
        target: () => q(".block:not(.is-locked):not(.is-mined)") || q("#mine-grid"),
        title: "MINING A BLOCK",
        body: "Press and hold a mineable block to start mining it. Let go early and it cancels with no penalty.",
    },
    {
        id: "too-weak",
        page: "map.html",
        type: "info",
        target: () => q(".block.is-too-weak") || q("#mine-grid"),
        title: () => (q(".block.is-too-weak") ? "TOO WEAK TO MINE" : "A HEADS UP"),
        body: () =>
            q(".block.is-too-weak")
                ? "That red tint means your current tool isn't strong enough for that mineral yet. You'll need a better pickaxe."
                : "If a mineral ever looks red-tinted, your current tool isn't strong enough for it yet. You'll need a better pickaxe.",
    },
    {
        id: "tutorial-done",
        page: "map.html",
        type: "info",
        target: null,
        title: "THAT'S THE BASICS!",
        body: "Start a run, gear up at the shop, check your inventory, and dive. Good luck out there, miner.",
    },
];

const readTutorialState = () => {
    try {
        const raw = localStorage.getItem(TUTORIAL_STORAGE_KEY);
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
};

const persistTutorialState = (state) => {
    try {
        localStorage.setItem(TUTORIAL_STORAGE_KEY, JSON.stringify(state));
    } catch {
    }
};

const clearTutorialState = () => {
    try {
        localStorage.removeItem(TUTORIAL_STORAGE_KEY);
    } catch {
    }
};

const tutorialPlayerId = () => localStorage.getItem("playerId");

const fetchPlayer = async () => {
    const playerId = tutorialPlayerId();
    if (!playerId) return null;
    try {
        const res = await fetch(`/api/players/${playerId}`, { headers: authHeaders() });
        if (!res.ok) return null;
        return await res.json();
    } catch {
        return null;
    }
};

const markServerTutorialCompleted = async () => {
    const playerId = tutorialPlayerId();
    if (!playerId) return;
    try {
        await fetch(`/api/players/${playerId}/tutorial-complete`, {
            method: "POST",
            headers: authHeaders(),
        });
    } catch {
    }
};

const resolveStepIndex = (storedIndex) => {
    let idx = storedIndex;
    while (idx < STEPS.length && STEPS[idx].page !== CURRENT_PAGE) {
        if (idx + 1 < STEPS.length && STEPS[idx + 1].page === CURRENT_PAGE) {
            idx++;
        } else {
            return null;
        }
    }
    return idx < STEPS.length ? idx : null;
};

const applyAutoSkips = (idx) => {
    let next = idx;
    while (next < STEPS.length && STEPS[next].page === CURRENT_PAGE && STEPS[next].autoSkipIf?.()) {
        next++;
    }
    return next;
};

const PAGE_READY_CHECKS = {
    "menu.html": () => Boolean(q("#runs-scroller .run-card")),
    "game.html": () => true,
    "shops.html": () => Boolean(q("#shelf-grid .item-card, #shelf-grid .shelf-empty")),
    "inventory.html": () => Boolean(q("#inventory-grid .item-card, #inventory-grid .inv-empty")),
    "map.html": () => {
        const overlay = document.getElementById("loading-overlay");
        return Boolean(overlay && overlay.style.display === "none");
    },
};

const waitForPageReady = async (timeoutMs = 6000, intervalMs = 150) => {
    const check = PAGE_READY_CHECKS[CURRENT_PAGE] || (() => true);
    const start = Date.now();
    while (!check() && Date.now() - start < timeoutMs) {
        await new Promise((resolve) => setTimeout(resolve, intervalMs));
    }
};

const waitForTarget = async (step, timeoutMs = 4000, intervalMs = 150) => {
    if (!step.target) return null;
    const start = Date.now();
    let el = step.target();
    while (!el && Date.now() - start < timeoutMs) {
        await new Promise((resolve) => setTimeout(resolve, intervalMs));
        el = step.target();
    }
    return el;
};

let currentStepIndex = null;
let repositionTimer = null;
let currentTutorialLiftEls = [];

const ensureOverlayNodes = () => {
    if (document.getElementById("tutorial-callout")) return;
    ["tutorial-panel-top", "tutorial-panel-bottom", "tutorial-panel-left", "tutorial-panel-right"].forEach((id) => {
        const div = document.createElement("div");
        div.id = id;
        div.className = "tutorial-panel";
        document.body.appendChild(div);
    });

    const holeBlock = document.createElement("div");
    holeBlock.id = "tutorial-hole-block";
    holeBlock.className = "tutorial-hole-block";
    document.body.appendChild(holeBlock);

    const ring = document.createElement("div");
    ring.id = "tutorial-ring";
    ring.className = "tutorial-ring";
    document.body.appendChild(ring);

    const callout = document.createElement("div");
    callout.id = "tutorial-callout";
    callout.className = "tutorial-callout";
    document.body.appendChild(callout);
};

const removeOverlayNodes = () => {
    [
        "tutorial-panel-top",
        "tutorial-panel-bottom",
        "tutorial-panel-left",
        "tutorial-panel-right",
        "tutorial-hole-block",
        "tutorial-ring",
        "tutorial-callout",
    ].forEach((id) => document.getElementById(id)?.remove());
};

const setBox = (id, left, top, width, height) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
    el.style.width = `${Math.max(0, width)}px`;
    el.style.height = `${Math.max(0, height)}px`;
};

const positionPanelsAndRing = (targetEl, blockHole) => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const ring = document.getElementById("tutorial-ring");
    const holeBlock = document.getElementById("tutorial-hole-block");

    if (!targetEl) {
        setBox("tutorial-panel-top", 0, 0, vw, vh);
        setBox("tutorial-panel-bottom", 0, vh, vw, 0);
        setBox("tutorial-panel-left", 0, 0, 0, vh);
        setBox("tutorial-panel-right", vw, 0, 0, vh);
        ring.style.display = "none";
        holeBlock.style.display = "none";
        return null;
    }

    const rect = targetEl.getBoundingClientRect();
    const top = Math.max(0, rect.top - TUTORIAL_HOLE_PADDING);
    const left = Math.max(0, rect.left - TUTORIAL_HOLE_PADDING);
    const right = Math.min(vw, rect.right + TUTORIAL_HOLE_PADDING);
    const bottom = Math.min(vh, rect.bottom + TUTORIAL_HOLE_PADDING);
    const width = Math.max(0, right - left);
    const height = Math.max(0, bottom - top);

    setBox("tutorial-panel-top", 0, 0, vw, top);
    setBox("tutorial-panel-bottom", 0, bottom, vw, vh - bottom);
    setBox("tutorial-panel-left", 0, top, left, height);
    setBox("tutorial-panel-right", right, top, vw - right, height);

    ring.style.display = "block";
    setBox("tutorial-ring", left, top, width, height);

    if (blockHole) {
        holeBlock.style.display = "block";
        setBox("tutorial-hole-block", left, top, width, height);
    } else {
        holeBlock.style.display = "none";
    }

    return { left, top, right, bottom, width, height };
};

const positionCallout = (holeRect) => {
    const callout = document.getElementById("tutorial-callout");
    const margin = 16;
    callout.style.visibility = "hidden";
    requestAnimationFrame(() => {
        const cw = callout.offsetWidth;
        const ch = callout.offsetHeight;
        let left;
        let top;
        if (!holeRect) {
            left = (window.innerWidth - cw) / 2;
            top = (window.innerHeight - ch) / 2;
        } else {
            left = holeRect.left + holeRect.width / 2 - cw / 2;
            left = Math.min(Math.max(left, margin), window.innerWidth - cw - margin);
            top = holeRect.bottom + margin;
            if (top + ch > window.innerHeight - margin) {
                top = Math.max(margin, holeRect.top - ch - margin);
            }
        }
        callout.style.left = `${left}px`;
        callout.style.top = `${top}px`;
        callout.style.visibility = "visible";
    });
};

const renderCalloutContent = (step, idx) => {
    const callout = document.getElementById("tutorial-callout");
    const isLast = idx === STEPS.length - 1;
    const title = typeof step.title === "function" ? step.title() : step.title;
    const body = typeof step.body === "function" ? step.body() : step.body;
    const showNext = step.type === "info" || isLast;

    callout.innerHTML = `
        <div class="tutorial-callout-eyebrow">TUTORIAL &middot; STEP ${idx + 1} / ${STEPS.length}</div>
        <div class="tutorial-callout-title">${title}</div>
        <div class="tutorial-callout-body">${body}</div>
        ${showNext ? "" : '<div class="tutorial-callout-hint">&rarr; DO THE HIGHLIGHTED ACTION TO CONTINUE</div>'}
        <div class="tutorial-callout-actions">
            <button type="button" class="tutorial-btn tutorial-btn-stop" id="tutorial-stop-btn">STOP TUTORIAL</button>
            ${showNext ? `<button type="button" class="tutorial-btn tutorial-btn-next" id="tutorial-next-btn">${isLast ? "FINISH" : "NEXT &#9656;"}</button>` : ""}
        </div>
    `;

    document.getElementById("tutorial-stop-btn").onclick = showStopConfirmGate;
    if (showNext) {
        document.getElementById("tutorial-next-btn").onclick = () => {
            if (isLast) {
                finishTutorial();
            } else {
                runStepExitThenAdvance(step);
            }
        };
    }
};

const stopRepositionLoop = () => {
    if (repositionTimer) {
        clearInterval(repositionTimer);
        repositionTimer = null;
    }
};

const clearTutorialLiftClasses = () => {
    currentTutorialLiftEls.forEach((el) => el.classList.remove("tutorial-lift", "tutorial-lift-interactive"));
    currentTutorialLiftEls = [];
};

const applyTutorialLiftClasses = (step) => {
    clearTutorialLiftClasses();
    ["item-tooltip", "inventory-overlay"].forEach((id) => {
        const el = document.getElementById(id);
        if (el) {
            el.classList.add("tutorial-lift");
            if (step?.auxOnTop) el.classList.add("tutorial-lift-interactive");
            currentTutorialLiftEls.push(el);
        }
    });
};

const refreshSpotlightPosition = (step) => {
    const targetEl = step.target ? step.target() : null;
    const holeRect = positionPanelsAndRing(targetEl, step.type === "info");
    positionCallout(holeRect);
};

const renderSpotlight = (step, idx) => {
    ensureOverlayNodes();
    applyTutorialLiftClasses(step);
    renderCalloutContent(step, idx);
    refreshSpotlightPosition(step);

    stopRepositionLoop();
    repositionTimer = setInterval(() => {
        if (step.autoSkipIf?.()) {
            advanceStep();
            return;
        }
        if (step.id === "consumables-modal" && !mapInventoryModalIsOpen()) {
            step.onEnter?.();
        }
        refreshSpotlightPosition(step);
    }, 250);
};

const runStepExitThenAdvance = async (step) => {
    stopRepositionLoop();
    try {
        await step.onExit?.();
    } catch {
    }
    advanceStep();
};

const renderStep = async (idx) => {
    currentStepIndex = idx;
    const step = STEPS[idx];

    try {
        await step.onEnter?.();
    } catch {
    }

    await waitForTarget(step);
    renderSpotlight(step, idx);
};

const advanceStep = () => {
    const nextIdx = currentStepIndex + 1;
    if (nextIdx >= STEPS.length) {
        finishTutorial();
        return;
    }
    persistTutorialState({ status: "active", stepIndex: nextIdx });
    renderStep(nextIdx);
};

const renderGate = ({ title, body, actions }) => {
    stopRepositionLoop();
    removeOverlayNodes();
    clearTutorialLiftClasses();
    document.getElementById("tutorial-gate-overlay")?.remove();

    const overlay = document.createElement("div");
    overlay.id = "tutorial-gate-overlay";
    overlay.className = "tutorial-gate-overlay";
    overlay.innerHTML = `
        <div class="tutorial-gate-box">
            <div class="tutorial-gate-title">${title}</div>
            <div class="tutorial-gate-body">${body}</div>
            <div class="tutorial-gate-actions">
                ${actions.map((action, i) => `<button type="button" class="tutorial-btn ${action.className}" id="tutorial-gate-action-${i}">${action.label}</button>`).join("")}
            </div>
        </div>
    `;
    document.body.appendChild(overlay);
    actions.forEach((action, i) => {
        document.getElementById(`tutorial-gate-action-${i}`).onclick = action.onClick;
    });
};

const removeGate = () => {
    document.getElementById("tutorial-gate-overlay")?.remove();
};

const showOptInGate = () => {
    renderGate({
        title: "WELCOME ABOARD, MINER!",
        body: "New here? We can walk you through starting a run, the shop, your inventory, and your first dive underground.",
        actions: [
            {
                label: "SKIP TUTORIAL",
                className: "tutorial-btn-stop",
                onClick: async () => {
                    removeGate();
                    clearTutorialState();
                    await markServerTutorialCompleted();
                },
            },
            {
                label: "START TUTORIAL",
                className: "tutorial-btn-next",
                onClick: () => {
                    persistTutorialState({ status: "active", stepIndex: 0 });
                    removeGate();
                    if (CURRENT_PAGE !== STEPS[0].page) {
                        window.location.href = STEPS[0].page;
                    } else {
                        renderStep(0);
                    }
                },
            },
        ],
    });
};

const showOffCourseGate = (storedIndex) => {
    const expectedPage = STEPS[storedIndex]?.page || STEPS[0].page;
    renderGate({
        title: "OFF THE TUTORIAL PATH",
        body: "Looks like you wandered away mid-tutorial. Want to jump back in, or stop here?",
        actions: [
            {
                label: "STOP TUTORIAL",
                className: "tutorial-btn-stop",
                onClick: async () => {
                    removeGate();
                    clearTutorialState();
                    await markServerTutorialCompleted();
                },
            },
            {
                label: "BACK TO TUTORIAL",
                className: "tutorial-btn-next",
                onClick: () => {
                    window.location.href = expectedPage;
                },
            },
        ],
    });
};

const showStopConfirmGate = () => {
    const resumeIdx = currentStepIndex;
    renderGate({
        title: "STOP THE TUTORIAL?",
        body: "You won't be able to pick back up where you left off later.",
        actions: [
            {
                label: "KEEP GOING",
                className: "tutorial-btn-stop",
                onClick: () => {
                    removeGate();
                    renderStep(resumeIdx);
                },
            },
            {
                label: "YES, STOP",
                className: "tutorial-btn-confirm",
                onClick: async () => {
                    removeGate();
                    clearTutorialState();
                    await markServerTutorialCompleted();
                },
            },
        ],
    });
};

const finishTutorial = () => {
    stopRepositionLoop();
    removeOverlayNodes();
    clearTutorialLiftClasses();
    renderGate({
        title: "TUTORIAL COMPLETE!",
        body: "You've got the basics down. Good luck out there, miner.",
        actions: [
            {
                label: "LET'S GO",
                className: "tutorial-btn-next",
                onClick: async () => {
                    removeGate();
                    clearTutorialState();
                    await markServerTutorialCompleted();
                },
            },
        ],
    });
};

const initTutorial = async () => {
    if (!localStorage.getItem("token") || !tutorialPlayerId()) return;

    const player = await fetchPlayer();
    if (!player || player.tutorialCompleted) return;

    const state = readTutorialState();
    if (!state || state.status !== "active") {
        showOptInGate();
        return;
    }

    await waitForPageReady();

    let idx = resolveStepIndex(state.stepIndex);
    if (idx === null) {
        showOffCourseGate(state.stepIndex);
        return;
    }

    idx = applyAutoSkips(idx);
    if (idx >= STEPS.length) {
        finishTutorial();
        return;
    }

    if (idx !== state.stepIndex) persistTutorialState({ status: "active", stepIndex: idx });
    renderStep(idx);
};

initTutorial();