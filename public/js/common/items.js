const itemIconUrl = (item) => `images/items/${slugify(item.name || "item")}.png`;

const handleItemIconError = (imgEl) => {
    const placeholder = document.createElement("div");
    placeholder.className = "item-image-placeholder";
    placeholder.textContent = imgEl.dataset.itemName || "UNKNOWN";
    imgEl.replaceWith(placeholder);
};

const escapeHtml = (str) =>
    String(str ?? "").replace(
        /[&<>"']/g,
        (ch) =>
            ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
                ch
            ],
    );

const formatItemCount = (count) => `${count} ITEM${count !== 1 ? "S" : ""}`;

const renderItemGrid = (gridEl, entries, { equippedToolId, tooltipHandler, emptyHtml, cardClickHandler }) => {
    if (!entries.length) {
        gridEl.innerHTML = emptyHtml;
        return;
    }

    gridEl.innerHTML = entries
        .map((entry) => {
            const { item } = entry;
            const isEquipped =
                item.type === "tool" && String(equippedToolId) === String(item.id);
            const isClickable = Boolean(cardClickHandler) && item.type !== "upgrade";
            const clickAttr = cardClickHandler
                ? ` onclick="${cardClickHandler}(event, '${entry.id}', '${item.id}', '${item.type}')"`
                : "";

            return `
                <div class="item-card ${isEquipped ? "equipped" : ""} ${isClickable ? "item-card-clickable" : ""}"${clickAttr}
                     onmouseenter="${tooltipHandler}(event, '${entry.id}')"
                     onmouseleave="scheduleHideTooltip()">
                    <img class="item-icon" src="${itemIconUrl(item)}"
                         alt="${escapeHtml(item.name)}"
                         data-item-name="${escapeHtml((item.name || "UNKNOWN").toUpperCase())}"
                         onerror="handleItemIconError(this)">
                    <div class="item-quantity-row">
                        <span class="item-quantity">×${entry.quantity}</span>
                        ${
                            isEquipped
                                ? '<span class="item-equipped-tag">EQUIPPED</span>'
                                : `<span class="item-type-tag">${item.type.toUpperCase()}</span>`
                        }
                    </div>
                </div>
            `;
        })
        .join("");
};

const tooltipStatRow = (key, value, extraValueClass = "") => `
            <div class="tooltip-stat-row">
                <span class="tooltip-stat-key">${key}</span>
                <span class="tooltip-stat-val${extraValueClass ? ` ${extraValueClass}` : ""}">${value}</span>
            </div>`;

const tooltipActionLabel = (isTool, isEquipped) => {
    if (!isTool) return { label: "USE", disabled: false };
    return { label: isEquipped ? "EQUIPPED" : "EQUIP", disabled: isEquipped };
};

const buildItemTooltipHTML = (
    entry,
    { equippedToolId, actionHandler, showSingleUse = false, getMinesLabel, hideAction = false, toolOnlyAction = false },
) => {
    const { item } = entry;
    const isTool = item.type === "tool";
    const isEquipped = isTool && String(equippedToolId) === String(item.id);
    const { label: actionLabel, disabled: actionDisabled } = tooltipActionLabel(isTool, isEquipped);
    const minesRow =
        isTool && typeof getMinesLabel === "function"
            ? `<div class="tooltip-stat-row wrap-row">
                <span class="tooltip-stat-key">MINES</span>
                <span class="tooltip-stat-val">${getMinesLabel(item.power)}</span>
               </div>`
            : "";

    const singleUseRow = showSingleUse
        ? tooltipStatRow("SINGLE USE", item.isSingleUse ? "YES" : "NO")
        : "";
    const statusRow = isEquipped
        ? tooltipStatRow("STATUS", "EQUIPPED", "green")
        : "";

    const showActionButton = !hideAction && (!toolOnlyAction || isTool);
    const actionButton = showActionButton
        ? `<button class="tooltip-action-btn ${isEquipped ? "equipped" : ""}" ${actionDisabled ? "disabled" : ""}
                onclick="${actionHandler}('${entry.id}', '${item.id}', ${isTool})">
            ${actionLabel}
        </button>`
        : "";

    return `
        <div class="tooltip-name">${(item.name || "UNKNOWN").toUpperCase()}</div>
        <div class="tooltip-type">${item.type.toUpperCase()}</div>
        <div class="tooltip-desc">${item.description || "No description available."}</div>
        <div class="tooltip-stats">${tooltipStatRow("EFFECT", `${item.effectType} +${item.effectValue}`)}${minesRow}${tooltipStatRow("QUANTITY", `×${entry.quantity}`)}${singleUseRow}${statusRow}
        </div>
        ${actionButton}
    `;
};

const runItemAction = async ({ activeRunId, showToast, failMessage, prepare, request, onSuccess }) => {
    if (!activeRunId()) return;
    try {
        const ctx = prepare ? await prepare() : undefined;
        const res = await request();
        const data = await res.json();

        if (!res.ok) {
            showToast(data.error?.message || failMessage, true);
            return;
        }

        await onSuccess(data, ctx);
    } catch {
        showToast(`${failMessage} Check connection.`, true);
    }
};

const makeEquipToolHandler = ({ activeRunId, showToast, hideTooltip, beforeToast, afterToast }) =>
    (itemId) =>
        runItemAction({
            activeRunId,
            showToast,
            failMessage: "Couldn't equip tool.",
            request: () =>
                fetch(`/api/runs/${activeRunId()}`, {
                    method: "PUT",
                    headers: authHeaders(),
                    body: JSON.stringify({ equippedToolId: itemId }),
                }),
            onSuccess: async () => {
                await beforeToast?.(itemId);
                showToast("Tool equipped!");
                hideTooltip();
                await afterToast();
            },
        });

const makeUseItemHandler = ({ activeRunId, showToast, hideTooltip, beforeFetch, beforeToast, afterToast, extraBody }) =>
    (itemId) =>
        runItemAction({
            activeRunId,
            showToast,
            failMessage: "Couldn't use item.",
            prepare: beforeFetch,
            request: () =>
                fetch(`/api/runs/${activeRunId()}/inventory/use`, {
                    method: "POST",
                    headers: authHeaders(),
                    body: JSON.stringify({ itemId, ...(extraBody?.() || {}) }),
                }),
            onSuccess: async (data, ctx) => {
                await beforeToast?.(data, ctx);
                showToast(`Used! Effect: ${data.effectApplied}`);
                hideTooltip();
                await afterToast?.();
            },
        });
