let tooltipHideTimer = null;

const positionTooltip = (cardRect) => {
    const tooltip = document.getElementById("item-tooltip");
    const margin = 10;
    const tw = tooltip.offsetWidth;
    const th = tooltip.offsetHeight;

    let left = cardRect.left + cardRect.width / 2;
    left = Math.min(
        Math.max(left, tw / 2 + margin),
        window.innerWidth - tw / 2 - margin,
    );

    let top = cardRect.top - th - margin;
    if (top < margin) {
        top = cardRect.bottom + margin;
    }

    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${top}px`;
};

const showTooltipHTML = (html, cardRect) => {
    clearTimeout(tooltipHideTimer);
    const tooltip = document.getElementById("item-tooltip");
    tooltip.innerHTML = html;
    tooltip.classList.add("show");
    positionTooltip(cardRect);
};

const scheduleHideTooltip = () => {
    clearTimeout(tooltipHideTimer);
    tooltipHideTimer = setTimeout(hideTooltip, 120);
};

const cancelHideTooltip = () => clearTimeout(tooltipHideTimer);

const hideTooltip = () => {
    clearTimeout(tooltipHideTimer);
    document.getElementById("item-tooltip").classList.remove("show");
};

const makeShowTooltip = (findEntry, buildHTML) => (evt, entryId) => {
    const entry = findEntry(entryId);
    if (!entry) return;
    showTooltipHTML(buildHTML(entry), evt.currentTarget.getBoundingClientRect());
};